import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import { jwt } from '@elysiajs/jwt';
import { db } from '@naploo/db';
import { users, otps, refreshTokens } from '@naploo/db/schema';
import { randomInt, createHash, timingSafeEqual } from 'crypto';
import { sql } from 'drizzle-orm';

// phone -> consecutive wrong OTP attempts (in memory; resets on restart, which is acceptable for a 10 minute lock)
const otpFailures = new Map<string, { count: number; first: number; until: number }>();

if (process.env.NODE_ENV !== 'production') {
  console.warn('WARNING: auth-service is not in production mode: OTPs are returned in API responses. Set NODE_ENV=production once SMS (MSG91) keys are configured.');
}
import { eq, and, gt, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

import { ALLOWED_ORIGINS } from '../../_shared/cors';


// ─── Password reset (partner and staff accounts) ─────────────
// Code goes to the phone on the account. Admin accounts are excluded on purpose: while phone OTPs
// are shown in responses (dev mode), a reset by OTP would let anyone plant a password on an admin.
db.execute(sql`CREATE TABLE IF NOT EXISTS password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  used boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
)`).catch((e: any) => console.error('password_resets init failed', e?.message));
db.execute(sql`ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS rotated_at timestamptz`).catch((e: any) => console.error('rotated_at init failed', e?.message));
// A customer signed in on the mobile app stays signed in until they sign out: the refresh token lives a year and every
// refresh issues a fresh one, so regular use never runs it out. Everyone else keeps the 7 day limit.
const APP_REFRESH_DAYS = 365;
const WEB_REFRESH_DAYS = 30;
// Partners on the Naploo Partner app stay signed in the same way. Partner and admin web sessions keep the 7 day limit.
const refreshDays = (client: unknown, role: unknown) =>
  client === 'app' && (role === 'customer' || role === 'partner') ? APP_REFRESH_DAYS
    : role === 'customer' && client === 'web' ? WEB_REFRESH_DAYS : 7;
const ROTATION_GRACE_MS = 2 * 60 * 1000; // a parallel request from the same client may still present the old token
// email -> failed password logins; locks that email out of /login for 15 minutes after 5 misses
const loginFailures = new Map<string, { count: number; until: number }>();
const hashCode = (c: string) => createHash('sha256').update(c).digest('hex');
const rowsOf = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);
const RESET_ROLES = ['partner']; // partner owners and their staff
function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return 'Password must be at least 10 characters';
  if (pw.length > 128) return 'Password is too long';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password needs at least one letter and one number';
  return null;
}

const app = new Elysia()
  .use(cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  }))
  .use(jwt({
    name: 'jwt',
    secret: process.env.JWT_SECRET || 'naploo-jwt-secret-key-change-in-production-2026',
  }))
  .use(jwt({
    name: 'refreshJwt',
    secret: process.env.REFRESH_TOKEN_SECRET || 'naploo-refresh-token-secret-change-in-production',
  }))

  // ─── Health Check ───────────────────────────────────────────
  .get('/health', () => ({
    status: 'healthy',
    service: 'auth-service',
    timestamp: new Date().toISOString(),
  }))

  // ─── Dev helper: fetch latest unverified OTP for a phone ────
  // ENABLED in non-production environments only (so QA can self-serve while
  // SMS keys are not configured). Returns 404 in production.
  .get('/dev-otp/:phone', async ({ params, set }) => {
    if (process.env.NODE_ENV === 'production') {
      set.status = 404;
      return { success: false, message: 'Not available in production' };
    }
    const phone = decodeURIComponent(params.phone);
    const normalized = phone.startsWith('+91') ? phone : `+91${phone.replace(/^0+/, '')}`;
    const row = await db
      .select()
      .from(otps)
      .where(and(eq(otps.phone, normalized), eq(otps.verified, false)))
      .orderBy(desc(otps.createdAt))
      .limit(1);
    if (row.length === 0) {
      set.status = 404;
      return { success: false, message: 'No OTP found — send one first' };
    }
    return { success: true, phone: normalized, otp: row[0].otp, expiresAt: row[0].expiresAt };
  })

  // ─── Send OTP ───────────────────────────────────────────────
  .post('/send-otp', async ({ body, set }) => {
    const { phone } = body;

    // Normalize phone: ensure +91 prefix
    const normalizedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/^0+/, '')}`;

    // Rate limit: max 5 OTPs per phone in last 10 minutes
    const recentOtps = await db
      .select()
      .from(otps)
      .where(
        and(
          eq(otps.phone, normalizedPhone),
          gt(otps.createdAt, new Date(Date.now() - 10 * 60 * 1000))
        )
      );

    if (recentOtps.length >= 5) {
      set.status = 429;
      return {
        success: false,
        message: 'Too many OTP requests. Please wait 10 minutes.',
      };
    }

    // Generate 6-digit OTP
    const otp = randomInt(100000, 1000000).toString(); // CSPRNG, not Math.random
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Store OTP in database
    await db.insert(otps).values({
      phone: normalizedPhone,
      otp,
      expiresAt,
      verified: false,
    });

    // Send OTP via notification-service (MSG91 in prod, mock in dev)
    if (process.env.NODE_ENV !== 'production') console.log(`📱 OTP for ${normalizedPhone}: ${otp}`);
    const notifyUrl = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3008';
    fetch(`${notifyUrl}/notify/otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: normalizedPhone, otp }),
    }).catch((e) => console.error('notification-service unreachable:', e?.message));

    return {
      success: true,
      message: 'OTP sent successfully',
      // Include OTP in response for dev mode
      ...(process.env.NODE_ENV !== 'production' && { otp }),
    };
  }, {
    body: t.Object({
      phone: t.String({ minLength: 10, maxLength: 15 }),
    }),
  })

  // ─── Verify OTP & Login/Register ───────────────────────────
  .post('/verify-otp', async ({ body, jwt, refreshJwt, set }) => {
    const { phone, otp, name, email, client } = body as any;

    // Normalize phone
    const normalizedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/^0+/, '')}`;

    // Brute-force protection: 5 wrong codes per phone locks verification for 10 minutes
    const lock = otpFailures.get(normalizedPhone);
    if (lock && lock.until > Date.now()) {
      set.status = 429;
      return { success: false, message: 'Too many wrong codes. Please wait 10 minutes and request a new OTP.' };
    }

    // Find valid OTP (not expired, not already verified)
    const validOtp = await db
      .select()
      .from(otps)
      .where(
        and(
          eq(otps.phone, normalizedPhone),
          eq(otps.otp, otp),
          eq(otps.verified, false),
          gt(otps.expiresAt, new Date())
        )
      )
      .orderBy(desc(otps.createdAt))
      .limit(1);

    if (validOtp.length === 0) {
      const now = Date.now();
      const f = otpFailures.get(normalizedPhone);
      const fresh = f && now - f.first < 10 * 60 * 1000;
      const count = (fresh ? f!.count : 0) + 1;
      otpFailures.set(normalizedPhone, { count, first: fresh ? f!.first : now, until: count >= 5 ? now + 10 * 60 * 1000 : 0 });
      set.status = 401;
      return {
        success: false,
        message: 'Invalid or expired OTP',
      };
    }

    otpFailures.delete(normalizedPhone);
    // Mark OTP as verified
    await db
      .update(otps)
      .set({ verified: true })
      .where(eq(otps.id, validOtp[0].id));

    // Find existing user or create new one
    let user = await db
      .select()
      .from(users)
      .where(eq(users.phone, normalizedPhone))
      .limit(1);

    let isNewUser = false;

    if (user.length === 0) {
      // Create new user
      isNewUser = true;
      const referralCode = `NAP${Date.now().toString(36).toUpperCase()}`;

      const [newUser] = await db
        .insert(users)
        .values({
          phone: normalizedPhone,
          firstName: name || null,
          email: email || null,
          role: 'customer',
          status: 'active',
          phoneVerified: true,
          referralCode,
        })
        .returning();

      user = [newUser];
    } else {
      // Update existing user: mark phone verified, update last login
      await db
        .update(users)
        .set({
          phoneVerified: true,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
          // Update name/email if provided and not already set
          ...(name && !user[0].firstName && { firstName: name }),
          ...(email && !user[0].email && { email }),
        })
        .where(eq(users.id, user[0].id));
    }

    const userData = user[0];

    // Generate access token (15 minutes)
    const accessToken = await jwt.sign({
      userId: userData.id,
      role: userData.role,
      phone: normalizedPhone,
      exp: Math.floor(Date.now() / 1000) + 15 * 60,
    });

    // Generate refresh token (7 days, or a year for a customer on the app)
    const lifeDays = refreshDays(client, userData.role);
    const refreshTokenValue = await refreshJwt.sign({
      userId: userData.id,
      tokenId: randomUUID(),
      exp: Math.floor(Date.now() / 1000) + lifeDays * 24 * 60 * 60,
    });

    // Store refresh token in DB
    await db.insert(refreshTokens).values({
      userId: userData.id,
      token: refreshTokenValue,
      expiresAt: new Date(Date.now() + lifeDays * 24 * 60 * 60 * 1000),
    });

    return {
      success: true,
      message: isNewUser ? 'Account created successfully' : 'Login successful',
      isNewUser,
      user: {
        id: userData.id,
        phone: userData.phone,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        avatar: userData.avatar,
        role: userData.role,
        status: userData.status,
      },
      accessToken,
      refreshToken: refreshTokenValue,
    };
  }, {
    body: t.Object({
      phone: t.String({ minLength: 10, maxLength: 15 }),
      otp: t.String({ minLength: 6, maxLength: 6 }),
      name: t.Optional(t.String()),
      email: t.Optional(t.String()),
      client: t.Optional(t.String()),
    }),
  })

  // ─── Refresh Token ─────────────────────────────────────────
  .post('/refresh', async ({ body, jwt, refreshJwt, set }) => {
    const { refreshToken, client } = body as any;

    // Verify refresh token signature
    const payload = await refreshJwt.verify(refreshToken);
    if (!payload || !payload.userId) {
      set.status = 401;
      return { success: false, message: 'Invalid refresh token' };
    }

    // Check if token exists in DB and is not expired
    const storedToken = await db
      .select()
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.token, refreshToken),
          eq(refreshTokens.userId, payload.userId as string),
          gt(refreshTokens.expiresAt, new Date())
        )
      )
      .limit(1);

    if (storedToken.length === 0) {
      set.status = 401;
      return { success: false, message: 'Refresh token expired or revoked' };
    }

    // Get user
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId as string))
      .limit(1);

    if (user.length === 0 || user[0].status !== 'active') {
      set.status = 401;
      return { success: false, message: 'User not found or inactive' };
    }

    // Rotation: every refresh token works once. Presenting an already-used token after the short
    // grace window means it was copied, so every session of that user is ended.
    const rot = rowsOf(await db.execute(sql`SELECT rotated_at FROM refresh_tokens WHERE id = ${storedToken[0].id}`))[0];
    let newRefreshToken: string | undefined;
    if (rot?.rotated_at) {
      if (Date.now() - new Date(rot.rotated_at).getTime() > ROTATION_GRACE_MS) {
        await db.delete(refreshTokens).where(eq(refreshTokens.userId, user[0].id));
        set.status = 401;
        return { success: false, message: 'Session ended. Please sign in again.' };
      }
    } else {
      const claimed = rowsOf(await db.execute(sql`UPDATE refresh_tokens SET rotated_at = now() WHERE id = ${storedToken[0].id} AND rotated_at IS NULL RETURNING id`));
      if (claimed.length) {
        newRefreshToken = await refreshJwt.sign({
          userId: user[0].id,
          tokenId: randomUUID(),
          exp: Math.floor(Date.now() / 1000) + refreshDays(client, user[0].role) * 24 * 60 * 60,
        });
        await db.insert(refreshTokens).values({
          userId: user[0].id,
          token: newRefreshToken,
          expiresAt: new Date(Date.now() + refreshDays(client, user[0].role) * 24 * 60 * 60 * 1000),
        });
        db.execute(sql`DELETE FROM refresh_tokens WHERE user_id = ${user[0].id} AND (expires_at < now() OR rotated_at < now() - interval '1 day')`).catch(() => {});
      }
    }

    // Generate new access token
    const accessToken = await jwt.sign({
      userId: user[0].id,
      role: user[0].role,
      phone: user[0].phone,
      exp: Math.floor(Date.now() / 1000) + 15 * 60,
    });

    return {
      success: true,
      accessToken,
      ...(newRefreshToken && { refreshToken: newRefreshToken }),
      user: {
        id: user[0].id,
        phone: user[0].phone,
        email: user[0].email,
        firstName: user[0].firstName,
        lastName: user[0].lastName,
        avatar: user[0].avatar,
        role: user[0].role,
        status: user[0].status,
      },
    };
  }, {
    body: t.Object({
      refreshToken: t.String(),
      client: t.Optional(t.String()),
    }),
  })

  // ─── Email + Password Login (admin / staff / partner) ─────
  .post('/login', async ({ body, jwt, refreshJwt, set }) => {
    const email = body.email.toLowerCase().trim();
    const lock = loginFailures.get(email);
    if (lock && lock.until > Date.now()) {
      set.status = 429;
      return { success: false, message: 'Too many wrong passwords. Try again in 15 minutes, or reset your password.' };
    }
    const miss = () => {
      const c = (loginFailures.get(email)?.count ?? 0) + 1;
      loginFailures.set(email, { count: c, until: c >= 5 ? Date.now() + 15 * 60 * 1000 : 0 });
      if (c >= 5) loginFailures.set(email, { count: 0, until: Date.now() + 15 * 60 * 1000 });
    };
    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (found.length === 0 || !found[0].passwordHash) {
      miss();
      set.status = 401;
      return { success: false, message: 'Invalid email or password' };
    }
    const u = found[0];
    // Bun's built-in password verifier (argon2id) — supports argon2 + bcrypt hashes
    const ok = await Bun.password.verify(body.password, u.passwordHash as string).catch(() => false);
    if (!ok) {
      miss();
      set.status = 401;
      return { success: false, message: 'Invalid email or password' };
    }
    loginFailures.delete(email);
    if (u.status !== 'active') {
      set.status = 403;
      return { success: false, message: 'Account is not active' };
    }
    const accessToken = await jwt.sign({
      userId: u.id,
      role: u.role,
      phone: u.phone,
      exp: Math.floor(Date.now() / 1000) + 15 * 60,
    });
    const loginDays = refreshDays((body as any).client, u.role);
    const refreshTokenValue = await refreshJwt.sign({
      userId: u.id,
      tokenId: randomUUID(),
      exp: Math.floor(Date.now() / 1000) + loginDays * 24 * 60 * 60,
    });
    await db.insert(refreshTokens).values({
      userId: u.id,
      token: refreshTokenValue,
      expiresAt: new Date(Date.now() + loginDays * 24 * 60 * 60 * 1000),
    });
    return {
      success: true,
      message: 'Login successful',
      user: {
        id: u.id,
        phone: u.phone,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        avatar: u.avatar,
        role: u.role,
        status: u.status,
      },
      accessToken,
      refreshToken: refreshTokenValue,
    };
  }, {
    body: t.Object({ email: t.String(), password: t.String(), client: t.Optional(t.String()) }),
  })

  // ─── Forgot password: send a code to the phone on the account ───
  .post('/password/reset-request', async ({ body }) => {
    const generic = { success: true, message: 'If this email belongs to a partner account, a code has been sent to its registered phone.' };
    const email = body.email.toLowerCase().trim();
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!u || !u.phone || u.status !== 'active' || !RESET_ROLES.includes(String(u.role))) return generic;
    const recent = rowsOf(await db.execute(sql`SELECT 1 FROM password_resets WHERE user_id = ${u.id} AND created_at > now() - interval '1 hour'`));
    if (recent.length >= 3) return generic;
    const code = randomInt(100000, 1000000).toString();
    await db.execute(sql`INSERT INTO password_resets (user_id, code_hash, expires_at) VALUES (${u.id}, ${hashCode(code)}, now() + interval '10 minutes')`);
    const notifyUrl = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3008';
    fetch(`${notifyUrl}/notify/otp`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: u.phone, otp: code }),
    }).catch((e) => console.error('notification-service unreachable:', e?.message));
    // Same convention as /send-otp: the code is echoed only outside production.
    return { ...generic, ...(process.env.NODE_ENV !== 'production' && { otp: code }) };
  }, { body: t.Object({ email: t.String({ maxLength: 200 }) }) })

  .post('/password/reset', async ({ body, set }) => {
    const bad = passwordProblem(body.newPassword);
    if (bad) { set.status = 400; return { success: false, message: bad }; }
    const email = body.email.toLowerCase().trim();
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const fail = () => { set.status = 400; return { success: false, message: 'That code is wrong or has expired. Request a new one.' }; };
    if (!u || !RESET_ROLES.includes(String(u.role))) return fail();
    const r = rowsOf(await db.execute(sql`SELECT id, code_hash, attempts FROM password_resets WHERE user_id = ${u.id} AND used = false AND expires_at > now() ORDER BY created_at DESC LIMIT 1`))[0];
    if (!r || r.attempts >= 5) return fail();
    const a = Buffer.from(hashCode(body.otp.trim())), b = Buffer.from(r.code_hash);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      await db.execute(sql`UPDATE password_resets SET attempts = attempts + 1 WHERE id = ${r.id}`);
      return fail();
    }
    const hash = await Bun.password.hash(body.newPassword);
    await db.update(users).set({ passwordHash: hash, updatedAt: new Date() } as any).where(eq(users.id, u.id));
    await db.execute(sql`UPDATE password_resets SET used = true WHERE user_id = ${u.id}`);
    await db.delete(refreshTokens).where(eq(refreshTokens.userId, u.id)); // sign out everywhere
    return { success: true, message: 'Password updated. Sign in with your new password.' };
  }, { body: t.Object({ email: t.String({ maxLength: 200 }), otp: t.String({ maxLength: 10 }), newPassword: t.String({ maxLength: 200 }) }) })

  // ─── Signed-in user sets or changes their own password ───
  .post('/password/change', async ({ body, headers, jwt, set }) => {
    const ah = headers.authorization;
    const payload = ah?.startsWith('Bearer ') ? await jwt.verify(ah.slice(7)).catch(() => null) : null;
    if (!payload || !(payload as any).userId) { set.status = 401; return { success: false, message: 'Sign in first' }; }
    const [u] = await db.select().from(users).where(eq(users.id, (payload as any).userId as string)).limit(1);
    if (!u) { set.status = 404; return { success: false, message: 'User not found' }; }
    if (!u.email) { set.status = 400; return { success: false, message: 'Add an email address to your account first' }; }
    const bad = passwordProblem(body.newPassword);
    if (bad) { set.status = 400; return { success: false, message: bad }; }
    // An account that already has a password must prove it knows it.
    if (u.passwordHash) {
      const ok = await Bun.password.verify(body.currentPassword || '', u.passwordHash as string).catch(() => false);
      if (!ok) { set.status = 403; return { success: false, message: 'Current password is wrong' }; }
    }
    await db.update(users).set({ passwordHash: await Bun.password.hash(body.newPassword), updatedAt: new Date() } as any).where(eq(users.id, u.id));
    return { success: true, message: u.passwordHash ? 'Password changed.' : 'Password set. You can now sign in with your email and password.' };
  }, { body: t.Object({ currentPassword: t.Optional(t.String({ maxLength: 200 })), newPassword: t.String({ maxLength: 200 }) }) })

  // ─── Get Current User (Protected) ──────────────────────────
  .get('/me', async ({ headers, jwt, set }) => {
    const authHeader = headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      set.status = 401;
      return { success: false, message: 'No token provided' };
    }

    const token = authHeader.replace('Bearer ', '');
    const payload = await jwt.verify(token);

    if (!payload || !payload.userId) {
      set.status = 401;
      return { success: false, message: 'Invalid or expired token' };
    }

    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId as string))
      .limit(1);

    if (user.length === 0) {
      set.status = 404;
      return { success: false, message: 'User not found' };
    }

    const u = user[0];
    return {
      success: true,
      user: {
        id: u.id,
        phone: u.phone,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        avatar: u.avatar,
        role: u.role,
        status: u.status,
        city: u.city,
        state: u.state,
        phoneVerified: u.phoneVerified,
        emailVerified: u.emailVerified,
        createdAt: u.createdAt,
      },
    };
  })

  // ─── Update Profile ─────────────────────────────────────────
  .patch('/profile', async ({ body, headers, jwt, set }) => {
    const authHeader = headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      set.status = 401;
      return { success: false, message: 'No token provided' };
    }

    const token = authHeader.replace('Bearer ', '');
    const payload = await jwt.verify(token);

    if (!payload || !payload.userId) {
      set.status = 401;
      return { success: false, message: 'Invalid or expired token' };
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (body.firstName !== undefined) updateData.firstName = body.firstName;
    if (body.lastName !== undefined) updateData.lastName = body.lastName;
    if (body.email !== undefined) updateData.email = body.email;
    if (body.avatar !== undefined) updateData.avatar = body.avatar;
    if (body.city !== undefined) updateData.city = body.city;
    if (body.state !== undefined) updateData.state = body.state;
    if (body.address !== undefined) updateData.address = body.address;
    if (body.pincode !== undefined) updateData.pincode = body.pincode;

    const [updated] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, payload.userId as string))
      .returning();

    return {
      success: true,
      message: 'Profile updated',
      user: {
        id: updated.id,
        phone: updated.phone,
        email: updated.email,
        firstName: updated.firstName,
        lastName: updated.lastName,
        avatar: updated.avatar,
        role: updated.role,
        status: updated.status,
        city: updated.city,
        state: updated.state,
      },
    };
  }, {
    body: t.Object({
      firstName: t.Optional(t.String()),
      lastName: t.Optional(t.String()),
      email: t.Optional(t.String()),
      avatar: t.Optional(t.String()),
      city: t.Optional(t.String()),
      state: t.Optional(t.String()),
      address: t.Optional(t.String()),
      pincode: t.Optional(t.String()),
    }),
  })

  // ─── Logout ─────────────────────────────────────────────────
  .post('/logout', async ({ body, set }) => {
    const { refreshToken } = body;

    if (refreshToken) {
      // Delete refresh token from DB
      await db
        .delete(refreshTokens)
        .where(eq(refreshTokens.token, refreshToken));
    }

    return {
      success: true,
      message: 'Logged out successfully',
    };
  }, {
    body: t.Object({
      refreshToken: t.Optional(t.String()),
    }),
  })

  .listen({
    hostname: process.env.AUTH_SERVICE_HOST || '127.0.0.1',
    port: Number(process.env.AUTH_SERVICE_PORT || 3001),
  });

console.log(`
🔐 Auth Service running at http://localhost:${app.server?.port}
📡 Endpoints:
   POST /send-otp     - Send OTP to phone
   POST /verify-otp   - Verify OTP & login/register
   POST /refresh      - Refresh access token
   GET  /me           - Get current user profile
   PATCH /profile     - Update user profile
   POST /logout       - Logout & revoke refresh token
`);

export type AuthApp = typeof app;
