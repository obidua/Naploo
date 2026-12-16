import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { db } from '@naploo/db';
import {
  users, partners, rooms, podSets, pods, bookings,
  folios, folioCharges, folioPayments, payments,
  invoices, taxesConfig, staff, housekeepingStatus,
  services, serviceOrders,
} from '@naploo/db/schema';
import { eq, and, desc, sql, inArray, or, lt, gt } from 'drizzle-orm';
import { notifyBookingEvent } from '../../_shared/notify';
import { checkUnlockCode } from '../../_shared/unlock';
import { randomUUID } from 'crypto';
import { registerExtensions, registerApiKeys } from "./extensions";
import { registerQloParity } from "./qlo-parity";
import { registerQlo2 } from "./qlo2";
import { registerQlo3 } from "./qlo3";
import { registerErp, postLedger, paymentAccountCode } from "./erp";

// ─── Helpers ──────────────────────────────────────────────────
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Many guests avoid the number 13, so a booking number never contains it.
function genBookingNumber(): string {
  for (;;) {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.floor(100 + Math.random() * 900);
    const code = `NPL${ts}${rand}`;
    if (!code.includes('13')) return code;
  }
}

function genInvoiceNumber(partnerCode: string): string {
  const fy = new Date().getFullYear();
  let seq = Math.floor(1000 + Math.random() * 9000);
  while (String(seq).includes('13')) seq = Math.floor(1000 + Math.random() * 9000); // never the number 13
  return `${partnerCode}-${fy}-${seq}`;
}

// Normalize phone to +91 format
function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (phone.startsWith('+91')) return phone;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

// Find or create a customer user by phone (for walk-ins)
async function upsertWalkInCustomer(input: {
  phone: string;
  name?: string;
  email?: string;
}): Promise<string> {
  const normalizedPhone = normalizePhone(input.phone);
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.phone, normalizedPhone));
  if (existing) return existing.id;

  const parts = (input.name || '').trim().split(/\s+/);
  const firstName = parts[0] || null;
  const lastName = parts.slice(1).join(' ') || null;
  const [created] = await db
    .insert(users)
    .values({
      phone: normalizedPhone,
      email: input.email || null,
      firstName,
      lastName,
      role: 'customer',
      status: 'active',
      phoneVerified: false,
    })
    .returning({ id: users.id });
  return created.id;
}

// Resolve partner from x-user-id (must be owner or staff)
async function resolvePartnerForUser(userId: string) {
  const [s] = await db
    .select({ partnerId: staff.partnerId, role: staff.role })
    .from(staff)
    .where(and(eq(staff.userId, userId), eq(staff.status, 'active')))
    .limit(1);
  if (s) return s;
  const [p] = await db
    .select({ partnerId: partners.id })
    .from(partners)
    .where(eq(partners.userId, userId))
    .limit(1);
  if (p) return { partnerId: p.partnerId, role: 'owner' as const };
  return null;
}

// A folio is only visible to the property's own staff/owner (or an admin).
async function canAccessFolio(headers: Record<string, unknown>, folio: { partnerId: string }): Promise<boolean> {
  const uid = headers['x-user-id'] as string | undefined;
  const role = headers['x-user-role'] as string | undefined;
  if (!uid) return false;
  if (role === 'admin' || role === 'super_admin') return true;
  const link = await resolvePartnerForUser(uid);
  return !!link && link.partnerId === folio.partnerId;
}

// Compute total tax for taxable subtotal using partner's tax config

// All bookings (rooms + pods) that belong to a partner, newest first.
async function listPartnerBookings(partnerId: string, limit = 200) {
  const partnerRooms = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.partnerId, partnerId));
  const partnerSets = await db.select({ id: podSets.id }).from(podSets).where(eq(podSets.partnerId, partnerId));
  const setIds = partnerSets.map((s) => s.id);
  const partnerPods = await db
    .select({ id: pods.id })
    .from(pods)
    .where(or(eq(pods.partnerId, partnerId), setIds.length ? inArray(pods.podSetId, setIds) : eq(pods.partnerId, partnerId)));
  const roomIds = partnerRooms.map((r) => r.id);
  const podIds = partnerPods.map((p) => p.id);
  if (!roomIds.length && !podIds.length) return [];
  return db
    .select()
    .from(bookings)
    .where(or(
      roomIds.length ? inArray(bookings.roomId, roomIds) : sql`false`,
      podIds.length ? inArray(bookings.podId, podIds) : sql`false`
    ))
    .orderBy(desc(bookings.createdAt))
    .limit(limit);
}

// Front-desk view: add guest name/phone and the pod or room label to each booking.
async function withGuestAndUnit<T extends { userId: string | null; podId: string | null; roomId: string | null }>(list: T[]) {
  const uids = [...new Set(list.map((b) => b.userId).filter(Boolean) as string[])];
  const pids = [...new Set(list.map((b) => b.podId).filter(Boolean) as string[])];
  const rids = [...new Set(list.map((b) => b.roomId).filter(Boolean) as string[])];
  const us = uids.length ? await db.select({ id: users.id, firstName: users.firstName, lastName: users.lastName, phone: users.phone }).from(users).where(inArray(users.id, uids)) : [];
  const ps = pids.length ? await db.select({ id: pods.id, podNumber: pods.podNumber, position: pods.position }).from(pods).where(inArray(pods.id, pids)) : [];
  const rs = rids.length ? await db.select({ id: rooms.id, roomNumber: rooms.roomNumber }).from(rooms).where(inArray(rooms.id, rids)) : [];
  const bids = list.map((b: any) => b.id).filter(Boolean) as string[];
  const fs = bids.length ? await db.select({ id: folios.id, bookingId: folios.bookingId, balance: folios.balance, status: folios.status }).from(folios).where(inArray(folios.bookingId, bids)) : [];
  const fMap = new Map(fs.map((f) => [f.bookingId, f]));
  const uMap = new Map(us.map((u) => [u.id, u]));
  const pMap = new Map(ps.map((p) => [p.id, p]));
  const rMap = new Map(rs.map((r) => [r.id, r]));
  return list.map((b) => {
    const u = b.userId ? uMap.get(b.userId) : undefined;
    const p = b.podId ? pMap.get(b.podId) : undefined;
    const r = b.roomId ? rMap.get(b.roomId) : undefined;
    return {
      ...b,
      guestName: u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Guest' : 'Guest',
      guestPhone: u?.phone || null,
      folioId: fMap.get((b as any).id)?.id ?? null,
      folioBalance: fMap.has((b as any).id) ? Number(fMap.get((b as any).id)!.balance) : null,
      folioStatus: fMap.get((b as any).id)?.status ?? null,
      unitLabel: p ? `Pod ${p.podNumber}${p.position ? ` (${p.position})` : ''}` : r ? `Room ${r.roomNumber}` : null,
    };
  });
}

async function bookingBelongsToPartner(b: { podId: string | null; roomId: string | null }, partnerId: string) {
  if (b.roomId) {
    const [r] = await db.select({ partnerId: rooms.partnerId }).from(rooms).where(eq(rooms.id, b.roomId));
    return r?.partnerId === partnerId;
  }
  if (b.podId) {
    const [p] = await db.select({ partnerId: pods.partnerId, podSetId: pods.podSetId }).from(pods).where(eq(pods.id, b.podId));
    if (!p) return false;
    if (p.partnerId === partnerId) return true;
    if (p.podSetId) {
      const [ps] = await db.select({ partnerId: podSets.partnerId }).from(podSets).where(eq(podSets.id, p.podSetId));
      return ps?.partnerId === partnerId;
    }
  }
  return false;
}

// Online bookings reach the front desk without a folio. Open one at check-in so charges,
// payments (including anything already paid online) and the invoice all live in one place.
async function ensureFolio(b: typeof bookings.$inferSelect, partnerId: string, userId: string) {
  const [existing] = await db.select().from(folios).where(eq(folios.bookingId, b.id));
  if (existing) return existing;
  const total = Number(b.total);
  const paidRows = await db.select({ amount: payments.amount }).from(payments)
    .where(and(eq(payments.bookingId, b.id), eq(payments.status, 'completed' as any)));
  const paidOnline = round2(paidRows.reduce((sum, r) => sum + Number(r.amount), 0));
  const [folio] = await db.insert(folios).values({
    bookingId: b.id,
    partnerId,
    customerId: b.userId,
    status: 'open',
    totalCharges: String(total),
    totalPayments: String(paidOnline),
    balance: String(round2(total - paidOnline)),
  }).returning();
  const subtotal = Number(b.subtotal);
  const discount = Number(b.discount || 0);
  await db.insert(folioCharges).values([
    {
      folioId: folio.id, kind: b.bookingType === 'pod' ? 'pod' : 'room',
      description: `${b.bookingType === 'pod' ? 'Pod stay' : 'Room stay'} (booking ${b.bookingNumber})`,
      qty: 1, unitPrice: String(subtotal), amount: String(subtotal), taxable: true, addedBy: userId,
    },
    ...(discount > 0 ? [{ folioId: folio.id, kind: 'discount' as const, description: 'Discount', qty: 1, unitPrice: String(-discount), amount: String(-discount), taxable: false, addedBy: userId }] : []),
    { folioId: folio.id, kind: 'tax' as const, description: 'GST + applicable taxes', qty: 1, unitPrice: String(Number(b.gst)), amount: String(Number(b.gst)), taxable: false, addedBy: userId },
  ]);
  if (paidOnline > 0) {
    await db.insert(folioPayments).values({ folioId: folio.id, method: 'razorpay' as any, amount: String(paidOnline), reference: 'Paid online at booking', takenBy: userId });
  }
  return folio;
}

async function computeTax(partnerId: string, subtotal: number, applies: 'room' | 'fnb' | 'service'): Promise<number> {
  const rows = await db
    .select()
    .from(taxesConfig)
    .where(and(eq(taxesConfig.partnerId, partnerId), eq(taxesConfig.isActive, true)));
  // No tax rows configured yet (new partner): default to 12% GST so a bill is never tax-free by accident.
  if (rows.length === 0) return round2(subtotal * 0.12);
  let tax = 0;
  for (const r of rows) {
    if (r.appliesTo === 'all' || r.appliesTo === applies) {
      tax += subtotal * (Number(r.percent) / 100);
    }
  }
  return round2(tax);
}

// Overlap check for room or pod bookings
import { encryptField } from '../../_shared/secret';
import { ensureModelColumns, ownerFeeFor, normalizeSource, DIRECT_SOURCES } from '../../_shared/models';
import { ensureFeeTables, stampBookingFee, accrueDistributorShare } from '../../_shared/fees';
ensureModelColumns(db).catch((e: any) => console.error('model columns init failed', e?.message));
ensureFeeTables(db).catch((e: any) => console.error('fee tables init failed', e?.message));
import { isOverlapViolation, OVERLAP_MESSAGE } from '../../_shared/overlap';
const ACTIVE_STATUSES = ['pending', 'confirmed', 'checked_in'] as const;
async function findFreePod(podSetId: string, checkIn: Date, checkOut: Date): Promise<string | null> {
  const setPods = await db.select().from(pods).where(and(eq(pods.podSetId, podSetId), eq(pods.status, 'available')));
  for (const pod of setPods) {
    const overlaps = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.podId, pod.id),
          inArray(bookings.status, ACTIVE_STATUSES as unknown as string[]),
          lt(bookings.checkIn, checkOut),
          gt(bookings.checkOut, checkIn)
        )
      );
    if (overlaps.length === 0) return pod.id;
  }
  return null;
}

async function roomOverlaps(roomId: string, checkIn: Date, checkOut: Date): Promise<boolean> {
  const rows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.roomId, roomId),
        inArray(bookings.status, ACTIVE_STATUSES as unknown as string[]),
        lt(bookings.checkIn, checkOut),
        gt(bookings.checkOut, checkIn)
      )
    );
  return rows.length > 0;
}

// ─── Guest ID at check-in ─────────────────────────────────────
// We deliberately keep only the ID type, the last 4 characters and the name on it.
// Full ID numbers and ID photos are not stored (Aadhaar rules, and a breach risk we do not need).
const ID_TYPES = ['aadhaar', 'passport', 'driving_licence', 'voter_id', 'pan', 'other'] as const;
db.execute(sql`CREATE TABLE IF NOT EXISTS guest_id_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL,
  partner_id uuid NOT NULL,
  id_type varchar(20) NOT NULL,
  id_last4 varchar(4) NOT NULL,
  name_on_id varchar(120) NOT NULL,
  checked_by uuid,
  created_at timestamp NOT NULL DEFAULT now()
)`).then(() => db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_guest_id_booking ON guest_id_checks (booking_id)`))
  .catch((e) => console.error('[pms] guest_id_checks setup failed', e));

type GuestIdInput = { idType: string; idLast4: string; nameOnId: string };
function validGuestId(g: GuestIdInput | undefined | null): string | null {
  if (!g) return 'Record the guest\'s ID before check-in';
  if (!(ID_TYPES as readonly string[]).includes(g.idType)) return 'Choose an ID type';
  if (!/^[A-Za-z0-9]{4}$/.test(g.idLast4 || '')) return 'Enter the last 4 characters of the ID number';
  if (!g.nameOnId || g.nameOnId.trim().length < 2) return 'Enter the name as written on the ID';
  return null;
}
async function guestIdOnFile(bookingId: string): Promise<boolean> {
  const r: any = await db.execute(sql`SELECT 1 FROM guest_id_checks WHERE booking_id = ${bookingId} LIMIT 1`);
  return (Array.isArray(r) ? r : r.rows || []).length > 0;
}
async function saveGuestId(bookingId: string, partnerId: string, g: GuestIdInput, userId: string) {
  await db.execute(sql`INSERT INTO guest_id_checks (booking_id, partner_id, id_type, id_last4, name_on_id, checked_by)
    VALUES (${bookingId}, ${partnerId}, ${g.idType}, ${g.idLast4.toUpperCase()}, ${g.nameOnId.trim().slice(0, 120)}, ${userId})
    ON CONFLICT (booking_id) DO UPDATE SET id_type = EXCLUDED.id_type, id_last4 = EXCLUDED.id_last4, name_on_id = EXCLUDED.name_on_id, checked_by = EXCLUDED.checked_by`);
}
const guestIdSchema = t.Object({ idType: t.String(), idLast4: t.String(), nameOnId: t.String() });


// ─── Partner bank account (where settlements are paid) ───────
// The account number is encrypted at rest and only ever returned masked. Admin reads it
// through the admin service when paying, and marks it verified after checking it.
db.execute(sql`CREATE TABLE IF NOT EXISTS partner_bank_accounts (
  partner_id uuid PRIMARY KEY,
  holder_name varchar(120) NOT NULL,
  bank_name varchar(100) NOT NULL,
  ifsc varchar(11) NOT NULL,
  account_enc text NOT NULL,
  account_last4 varchar(4) NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  updated_by uuid,
  updated_at timestamptz DEFAULT now()
)`).catch((e: any) => console.error('partner_bank_accounts init failed', e?.message));

const app = new Elysia()
  .use(cors({ origin: true, credentials: true }))
  .onError(({ error, set }) => {
    if (isOverlapViolation(error)) { set.status = 409; return { success: false, message: OVERLAP_MESSAGE }; }
  })
  .use(
    swagger({
      path: '/swagger',
      documentation: {
        info: {
          title: 'Naploo PMS Service',
          version: '1.0.0',
          description: 'Property Management System — walk-in bookings, folios, F&B POS, invoices.',
        },
      },
    })
  )

  .get('/health', () => ({ status: 'healthy', service: 'pms-service', timestamp: new Date().toISOString() }))

  // ═══ Partner config (tier + feature flags) ═══════════════════
  .get('/me/config', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) {
      set.status = 401;
      return { success: false, message: 'Authentication required' };
    }
    const link = await resolvePartnerForUser(userId);
    if (!link) {
      set.status = 404;
      return { success: false, message: 'No partner profile for this user' };
    }
    const [p] = await db.select().from(partners).where(eq(partners.id, link.partnerId));
    return {
      success: true,
      partnerId: p.id,
      staffRole: link.role,
      tier: (p as any).tier,
      roomCountBand: (p as any).roomCountBand,
      featuresEnabled: (p as any).featuresEnabled,
      currency: (p as any).currency,
      timezone: (p as any).timezone,
      checkInTime: (p as any).checkInTime,
      checkOutTime: (p as any).checkOutTime,
    };
  })

  .patch('/me/config', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) {
      set.status = 401;
      return { success: false, message: 'Authentication required' };
    }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') {
      set.status = 403;
      return { success: false, message: 'Only the owner can edit configuration' };
    }
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (body.tier !== undefined) update.tier = body.tier;
    if (body.roomCountBand !== undefined) update.roomCountBand = body.roomCountBand;
    if (body.featuresEnabled !== undefined) update.featuresEnabled = body.featuresEnabled;
    if (body.checkInTime !== undefined) update.checkInTime = body.checkInTime;
    if (body.checkOutTime !== undefined) update.checkOutTime = body.checkOutTime;
    const [updated] = await db.update(partners).set(update as any).where(eq(partners.id, link.partnerId)).returning();
    return { success: true, partner: updated };
  }, {
    body: t.Object({
      tier: t.Optional(t.String()),
      roomCountBand: t.Optional(t.String()),
      featuresEnabled: t.Optional(t.Any()),
      checkInTime: t.Optional(t.String()),
      checkOutTime: t.Optional(t.String()),
    }),
  })

  // ═══ Walk-in booking (the core PMS action) ══════════════════
  .post('/walk-in', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) {
      set.status = 401;
      return { success: false, message: 'Authentication required' };
    }
    const link = await resolvePartnerForUser(userId);
    if (!link) {
      set.status = 403;
      return { success: false, message: 'Partner access required' };
    }
    const partnerId = link.partnerId;

    if (body.checkInNow) {
      const bad = validGuestId(body.guestId as GuestIdInput | undefined);
      if (bad) { set.status = 400; return { success: false, code: 'ID_REQUIRED', message: bad }; }
    }

    // 1. Upsert guest user
    const customerId = await upsertWalkInCustomer({
      phone: body.guestPhone,
      name: body.guestName,
      email: body.guestEmail,
    });

    // 2. Resolve unit + compute pricing
    const checkIn = new Date(body.checkIn);
    let checkOut: Date;
    let baseRate = 0;
    let units = 0;
    let bookingType: 'pod' | 'room' = 'room';
    let unitDescription = '';
    let lockedPodId: string | null = null;
    let lockedRoomId: string | null = null;

    if (body.kind === 'pod') {
      // Preferred: caller supplied a specific pod (single bunk).
      // Legacy: caller supplied a pod_set in unitId and we auto-pick a free pod.
      let podSetForPricing: typeof podSets.$inferSelect | undefined;
      let chosenPod: typeof pods.$inferSelect | undefined;
      if (body.podId) {
        const [pod] = await db.select().from(pods).where(eq(pods.id, body.podId));
        if (!pod) {
          set.status = 404;
          return { success: false, message: 'Pod not found' };
        }
        const [ps] = pod.podSetId ? await db.select().from(podSets).where(eq(podSets.id, pod.podSetId)) : [];
        if ((ps && ps.partnerId !== partnerId) || (!ps && pod.partnerId !== partnerId)) {
          set.status = 404;
          return { success: false, message: 'Pod not found in your hotel' };
        }
        podSetForPricing = ps;
        chosenPod = pod;
      } else {
        const [podSet] = await db.select().from(podSets).where(eq(podSets.id, body.unitId));
        if (!podSet || podSet.partnerId !== partnerId) {
          set.status = 404;
          return { success: false, message: 'Pod set not found in your hotel' };
        }
        podSetForPricing = podSet;
      }
      units = body.hours || 1;
      checkOut = new Date(checkIn.getTime() + units * 60 * 60 * 1000);
      baseRate = Number(chosenPod?.hourlyRate ?? podSetForPricing?.hourlyRate ?? 150);
      bookingType = 'pod';
      if (chosenPod) {
        if (chosenPod.status !== 'available') {
          set.status = 409;
          return { success: false, message: `Pod is ${chosenPod.status}` };
        }
        const overlaps = await db
          .select({ id: bookings.id })
          .from(bookings)
          .where(
            and(
              eq(bookings.podId, chosenPod.id),
              inArray(bookings.status, ACTIVE_STATUSES as unknown as string[]),
              lt(bookings.checkIn, checkOut),
              gt(bookings.checkOut, checkIn)
            )
          );
        if (overlaps.length > 0) {
          set.status = 409;
          return { success: false, message: 'This pod is already booked for the selected time' };
        }
        lockedPodId = chosenPod.id;
        unitDescription = `Pod ${chosenPod.podNumber} (${chosenPod.position}) × ${units} hr`;
      } else {
        const podId = await findFreePod(podSetForPricing!.id, checkIn, checkOut);
        if (!podId) {
          set.status = 409;
          return { success: false, message: 'No pods available for this time window' };
        }
        lockedPodId = podId;
        unitDescription = `Pod set ${podSetForPricing!.setNumber} × ${units} hr`;
      }
    } else {
      const [room] = await db.select().from(rooms).where(eq(rooms.id, body.unitId));
      if (!room || room.partnerId !== partnerId) {
        set.status = 404;
        return { success: false, message: 'Room not found in your hotel' };
      }
      units = body.nights || 1;
      checkOut = new Date(checkIn.getTime() + units * 24 * 60 * 60 * 1000);
      baseRate = Number(room.dailyRate);
      bookingType = 'room';
      unitDescription = `Room ${room.roomNumber}${room.name ? ` — ${room.name}` : ''} × ${units} night${units > 1 ? 's' : ''}`;
      const conflict = await roomOverlaps(room.id, checkIn, checkOut);
      if (conflict) {
        set.status = 409;
        return { success: false, message: 'Room is already booked for these dates' };
      }
      lockedRoomId = room.id;
    }

    // Multi-hour pod discount: KEEP IN SYNC with booking-service computeQuote and apps/web/src/lib/podPricing.ts
    const POD_HOUR_MULTIPLIERS: Record<number, number> = { 1: 1, 2: 1.8, 3: 2.5, 4: 3.2, 6: 4.5, 8: 5.5, 12: 7 };
    const stayCharge = bookingType === 'pod' ? round2(baseRate * (POD_HOUR_MULTIPLIERS[units] ?? units)) : round2(baseRate * units);
    const discount = round2(body.discount || 0);
    const taxableBase = Math.max(0, stayCharge - discount);
    const tax = await computeTax(partnerId, taxableBase, 'room');
    const total = round2(taxableBase + tax);
    // Where the booking came from decides the platform fee on owner-funded pods. Front desk bookings are walk-ins unless marked otherwise.
    const source = normalizeSource(body.source, DIRECT_SOURCES, 'walk_in');
    let ownerRate = 0.82;
    let feePercent = 18;
    let feeModel = 'split';
    if (bookingType === 'pod' && lockedPodId) {
      const [lp] = await db.select({ podSetId: pods.podSetId }).from(pods).where(eq(pods.id, lockedPodId));
      const fi = await ownerFeeFor(db, lp?.podSetId, source, checkIn);
      ownerRate = fi.ownerRate; feePercent = fi.fee; feeModel = fi.feeModel;
    }

    // 3. Create booking (source = walk_in)
    const [booking] = await db
      .insert(bookings)
      .values({
        bookingNumber: genBookingNumber(),
        userId: customerId,
        bookingType,
        roomId: lockedRoomId,
        podId: lockedPodId,
        guestCount: body.guestCount || 1,
        checkIn,
        checkOut,
        hours: bookingType === 'pod' ? units : null,
        nights: bookingType === 'room' ? units : null,
        baseRate: String(baseRate),
        subtotal: String(stayCharge),
        discount: String(discount),
        gst: String(tax),
        total: String(total),
        ownerShare: String(round2(taxableBase * ownerRate)),
        naplooShare: String(round2(taxableBase - round2(taxableBase * ownerRate))),
        status: 'confirmed',
        specialRequests: body.notes,
      })
      .returning();
    await stampBookingFee(db, booking.id, source, feePercent, feeModel);

    // 4. Open folio + post stay charge + tax
    const [folio] = await db
      .insert(folios)
      .values({
        bookingId: booking.id,
        partnerId,
        customerId,
        status: 'open',
        totalCharges: String(total),
        totalPayments: '0',
        balance: String(total),
      })
      .returning();

    await db.insert(folioCharges).values([
      {
        folioId: folio.id,
        kind: bookingType === 'pod' ? 'pod' : 'room',
        description: unitDescription,
        qty: units,
        // effective rate per unit, so qty x rate always equals the amount (pod packs are discounted)
        unitPrice: String(round2(stayCharge / Math.max(1, units))),
        amount: String(stayCharge),
        taxable: true,
        addedBy: userId,
      },
      ...(discount > 0 ? [{
        folioId: folio.id,
        kind: 'discount' as const,
        description: 'Walk-in discount',
        qty: 1,
        unitPrice: String(-discount),
        amount: String(-discount),
        taxable: false,
        addedBy: userId,
      }] : []),
      {
        folioId: folio.id,
        kind: 'tax' as const,
        description: 'GST + applicable taxes',
        qty: 1,
        unitPrice: String(tax),
        amount: String(tax),
        taxable: false,
        addedBy: userId,
      },
    ]);

    // 5. If payment is provided at booking time → record it
    let paid = false;
    if (body.payment && body.payment.method !== 'pay_later') {
      const payAmt = body.payment.amount ?? total;
      await db.insert(folioPayments).values({
        folioId: folio.id,
        method: body.payment.method as any,
        amount: String(payAmt),
        reference: body.payment.reference || null,
        takenBy: userId,
      });
      const newBalance = round2(total - payAmt);
      await db.update(folios).set({
        totalPayments: String(payAmt),
        balance: String(newBalance),
        updatedAt: new Date(),
      }).where(eq(folios.id, folio.id));
      paid = newBalance === 0;
    }

    // 6. Auto check-in if requested (ID already validated up front)
    if (body.checkInNow) {
      await saveGuestId(booking.id, link.partnerId, body.guestId as GuestIdInput, userId);
      await db.update(bookings).set({ status: 'checked_in', actualCheckIn: new Date(), updatedAt: new Date() }).where(eq(bookings.id, booking.id));
    }

    set.status = 201;
    return {
      success: true,
      booking,
      folio,
      summary: {
        guestId: customerId,
        bookingNumber: booking.bookingNumber,
        folioId: folio.id,
        unit: unitDescription,
        stayCharge,
        discount,
        tax,
        total,
        paid,
        balance: round2(total - (body.payment?.amount ?? 0)),
      },
    };
  }, {
    body: t.Object({
      kind: t.Union([t.Literal('room'), t.Literal('pod')]),
      unitId: t.String(),
      podId: t.Optional(t.String()),
      checkIn: t.String(),
      hours: t.Optional(t.Number()),
      nights: t.Optional(t.Number()),
      guestCount: t.Optional(t.Number()),
      guestName: t.String(),
      guestPhone: t.String(),
      guestEmail: t.Optional(t.String()),
      discount: t.Optional(t.Number()),
      notes: t.Optional(t.String()),
      source: t.Optional(t.String()), // walk_in (default), phone_direct, hotel_website, partner_portal
      checkInNow: t.Optional(t.Boolean()),
      guestId: t.Optional(guestIdSchema),
      payment: t.Optional(t.Object({
        method: t.Union([
          t.Literal('cash'), t.Literal('card'), t.Literal('upi'),
          t.Literal('razorpay'), t.Literal('cashfree'), t.Literal('wallet'), t.Literal('bank_transfer'),
          t.Literal('pay_later'),
        ]),
        amount: t.Optional(t.Number()),
        reference: t.Optional(t.String()),
      })),
    }),
  })

  // ═══ Folio operations ════════════════════════════════════════
  .get('/folios/:id', async ({ params, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const [folio] = await db.select().from(folios).where(eq(folios.id, params.id));
    if (!folio) { set.status = 404; return { success: false, message: 'Folio not found' }; }
    if (!(await canAccessFolio(headers as Record<string, unknown>, folio))) { set.status = 403; return { success: false, message: 'This folio belongs to another property' }; }
    const charges = await db.select().from(folioCharges).where(eq(folioCharges.folioId, folio.id)).orderBy(folioCharges.createdAt);
    const payments = await db.select().from(folioPayments).where(eq(folioPayments.folioId, folio.id)).orderBy(folioPayments.createdAt);
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, folio.bookingId));
    return { success: true, folio, booking, charges, payments };
  })

  .post('/folios/:id/charges', async ({ params, body, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const [folio] = await db.select().from(folios).where(eq(folios.id, params.id));
    if (!folio) { set.status = 404; return { success: false, message: 'Folio not found' }; }
    if (!(await canAccessFolio(headers as Record<string, unknown>, folio))) { set.status = 403; return { success: false, message: 'This folio belongs to another property' }; }
    if (folio.status !== 'open') { set.status = 400; return { success: false, message: 'Cannot add charges to a closed folio' }; }

    const amount = round2(body.qty * body.unitPrice);
    const [charge] = await db.insert(folioCharges).values({
      folioId: folio.id,
      kind: body.kind as any,
      description: body.description,
      qty: body.qty,
      unitPrice: String(body.unitPrice),
      amount: String(amount),
      taxable: body.taxable ?? true,
      addedBy: userId,
    }).returning();

    // Recompute totals
    const newCharges = round2(Number(folio.totalCharges) + amount);
    const newBalance = round2(newCharges - Number(folio.totalPayments));
    await db.update(folios).set({
      totalCharges: String(newCharges),
      balance: String(newBalance),
      updatedAt: new Date(),
    }).where(eq(folios.id, folio.id));

    return { success: true, charge, folioBalance: newBalance };
  }, {
    body: t.Object({
      kind: t.Union([
        t.Literal('room'), t.Literal('pod'), t.Literal('service'), t.Literal('fnb'),
        t.Literal('extra_guest'), t.Literal('tax'), t.Literal('discount'), t.Literal('adjustment'),
      ]),
      description: t.String(),
      qty: t.Number(),
      unitPrice: t.Number(),
      taxable: t.Optional(t.Boolean()),
    }),
  })

  .post('/folios/:id/payments', async ({ params, body, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const [folio] = await db.select().from(folios).where(eq(folios.id, params.id));
    if (!folio) { set.status = 404; return { success: false, message: 'Folio not found' }; }
    if (!(await canAccessFolio(headers as Record<string, unknown>, folio))) { set.status = 403; return { success: false, message: 'This folio belongs to another property' }; }

    const [payment] = await db.insert(folioPayments).values({
      folioId: folio.id,
      method: body.method as any,
      amount: String(body.amount),
      reference: body.reference || null,
      takenBy: userId,
    }).returning();

    const newPaid = round2(Number(folio.totalPayments) + body.amount);
    const newBalance = round2(Number(folio.totalCharges) - newPaid);
    await db.update(folios).set({
      totalPayments: String(newPaid),
      balance: String(newBalance),
      updatedAt: new Date(),
    }).where(eq(folios.id, folio.id));

    // ── Auto-ledger: post double entry for the payment ──
    // Debit cash/bank (asset), credit revenue 4000 (room) / 4010 (pod/hourly)
    try {
      let revenueCode = '4000';
      if ((folio as any).bookingId) {
        const [bk] = await db.select().from(bookings).where(eq(bookings.id, (folio as any).bookingId));
        if (bk?.bookingType === 'pod' || bk?.bookingType === 'hourly') revenueCode = '4010';
      }
      await postLedger({
        partnerId: (folio as any).partnerId,
        refType: 'folio_payment',
        refId: payment.id,
        description: `Folio payment ${payment.reference || payment.id} (${body.method})`,
        debitCode: paymentAccountCode(body.method),
        creditCode: revenueCode,
        amount: body.amount,
        createdBy: userId,
      });
    } catch (e) {
      console.error('postLedger(folio_payment) failed', e);
    }

    return { success: true, payment, folioBalance: newBalance };
  }, {
    body: t.Object({
      method: t.Union([
        t.Literal('cash'), t.Literal('card'), t.Literal('upi'),
        t.Literal('razorpay'), t.Literal('cashfree'), t.Literal('wallet'), t.Literal('bank_transfer'),
      ]),
      amount: t.Number(),
      reference: t.Optional(t.String()),
    }),
  })

  // Close folio + generate invoice
  .post('/folios/:id/checkout', async ({ params, body, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const [folio] = await db.select().from(folios).where(eq(folios.id, params.id));
    if (!folio) { set.status = 404; return { success: false, message: 'Folio not found' }; }
    if (!(await canAccessFolio(headers as Record<string, unknown>, folio))) { set.status = 403; return { success: false, message: 'This folio belongs to another property' }; }
    if (folio.status === 'closed') { set.status = 400; return { success: false, message: 'Folio is already closed' }; }
    if (Number(folio.balance) > 0 && !body?.allowDues) {
      set.status = 400;
      return { success: false, message: `Outstanding balance ₹${folio.balance}. Take payment or set allowDues=true.` };
    }

    const charges = await db.select().from(folioCharges).where(eq(folioCharges.folioId, folio.id));
    const taxableSum = charges.filter((c) => c.taxable).reduce((s, c) => s + Number(c.amount), 0);
    const taxSum = charges.filter((c) => c.kind === 'tax').reduce((s, c) => s + Number(c.amount), 0);
    const grossAmount = round2(Number(folio.totalCharges) - taxSum);

    // Resolve partner code from name (first 3 alpha chars uppercase)
    const [p] = await db.select().from(partners).where(eq(partners.id, folio.partnerId));
    const code = (p?.businessName || 'NPL').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'NPL';
    const invoiceNumber = genInvoiceNumber(code);

    const [invoice] = await db.insert(invoices).values({
      folioId: folio.id,
      invoiceNumber,
      grossAmount: String(grossAmount),
      taxAmount: String(round2(taxSum)),
      netAmount: String(folio.totalCharges),
      customerId: folio.customerId,
      customerGstNumber: body?.customerGstNumber || null,
      partnerId: folio.partnerId,
      status: 'issued',
    }).returning();

    await db.update(folios).set({
      status: 'closed',
      closedAt: new Date(),
      invoiceId: invoice.id,
      updatedAt: new Date(),
    }).where(eq(folios.id, folio.id));

    // Mark booking as checked-out if it was a stay
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, folio.bookingId));
    if (booking && ['confirmed', 'checked_in'].includes(booking.status)) {
      await db.update(bookings).set({
        status: 'checked_out',
        actualCheckOut: new Date(),
        updatedAt: new Date(),
      }).where(eq(bookings.id, booking.id));
      accrueDistributorShare(db, booking.id).catch((e: any) => console.error('distributor accrual failed', e?.message));
    }

    return { success: true, invoice, folioClosed: true };
  }, {
    body: t.Optional(t.Object({
      allowDues: t.Optional(t.Boolean()),
      customerGstNumber: t.Optional(t.String()),
    })),
  })

  // ═══ Today's operations (front-desk view) ═══════════════════
  .get('/today', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }

    const partnerId = link.partnerId;
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now); endOfDay.setHours(23, 59, 59, 999);

    const myBookings = await withGuestAndUnit(await listPartnerBookings(partnerId));

    const arrivalsToday = myBookings.filter((b) =>
      new Date(b.checkIn) >= startOfDay && new Date(b.checkIn) <= endOfDay
    );
    const departuresToday = myBookings.filter((b) =>
      new Date(b.checkOut) >= startOfDay && new Date(b.checkOut) <= endOfDay
    );
    const inHouse = myBookings.filter((b) => b.status === 'checked_in');

    // Pending dues = open folios with positive balance
    const openFolios = await db
      .select()
      .from(folios)
      .where(and(eq(folios.partnerId, partnerId), eq(folios.status, 'open')))
      .orderBy(desc(folios.openedAt));
    const totalDues = openFolios.reduce((s, f) => s + Number(f.balance), 0);

    return {
      success: true,
      summary: {
        arrivalsToday: arrivalsToday.length,
        departuresToday: departuresToday.length,
        inHouse: inHouse.length,
        openFolios: openFolios.length,
        totalDues: round2(totalDues),
      },
      arrivalsToday,
      departuresToday,
      inHouse,
      openFolios: openFolios.slice(0, 20),
    };
  })

  // Every booking at this property with guest and unit (used by the partner app)
  .get('/bookings', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const list = await withGuestAndUnit(await listPartnerBookings(link.partnerId, 300));
    return { success: true, count: list.length, bookings: list };
  })

  // Find a guest's booking by booking ID or phone (front desk, guest at the door)
  .get('/bookings/lookup', async ({ headers, query, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const q = (query.q || '').trim().toLowerCase();
    if (q.length < 3) return { success: true, bookings: [] };
    const all = await withGuestAndUnit(await listPartnerBookings(link.partnerId, 500));
    const digits = q.replace(/\D/g, '');
    const found = all.filter((b) =>
      b.bookingNumber.toLowerCase().includes(q) ||
      (digits.length >= 4 && (b.guestPhone || '').replace(/\D/g, '').endsWith(digits)) ||
      b.guestName.toLowerCase().includes(q)
    ).slice(0, 10);
    return { success: true, bookings: found };
  }, { query: t.Object({ q: t.Optional(t.String()) }) })

  // ═══ Booking lifecycle ═══════════════════════════════════════
  .post('/bookings/:id/check-in', async ({ params, headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b || !(await bookingBelongsToPartner(b, link.partnerId))) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    if (b.status === 'checked_in') { set.status = 409; return { success: false, message: 'This guest is already checked in' }; }
    if (!['pending', 'confirmed'].includes(b.status as string)) { set.status = 409; return { success: false, message: `Cannot check in a ${String(b.status).replace('_', ' ')} booking` }; }
    if (b.status === 'pending') {
      // Pay-at-property bookings have no online payment and may be checked in (the folio collects payment).
      // A pending booking with an unfinished online payment must wait for that payment.
      const attempts = await db.select({ status: payments.status }).from(payments).where(eq(payments.bookingId, b.id));
      if (attempts.length > 0 && !attempts.some((p) => ['completed', 'partially_refunded'].includes(p.status as string))) {
        set.status = 409;
        return { success: false, code: 'PAYMENT_PENDING', message: 'The guest started an online payment that has not completed. Wait for it, or ask the guest to pay at the desk after cancelling and rebooking.' };
      }
    }
    const given = (body as any)?.guestId as GuestIdInput | undefined;
    if (given) {
      const bad = validGuestId(given);
      if (bad) { set.status = 400; return { success: false, code: 'ID_INVALID', message: bad }; }
      await saveGuestId(b.id, link.partnerId, given, userId);
    } else if (!(await guestIdOnFile(b.id))) {
      set.status = 409;
      return { success: false, code: 'ID_REQUIRED', message: "Record the guest's ID before check-in" };
    }
    await ensureFolio(b, link.partnerId, userId);
    const [updated] = await db.update(bookings).set({
      status: 'checked_in',
      actualCheckIn: new Date(),
      updatedAt: new Date(),
    }).where(eq(bookings.id, params.id)).returning();
    notifyBookingEvent(params.id, 'checked_in').catch(() => {});
    return { success: true, booking: updated };
  }, { body: t.Optional(t.Object({ guestId: t.Optional(guestIdSchema) })) })

  // ─── Bank account for settlements (owner only) ───
  .get('/bank-account', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') { set.status = 403; return { success: false, message: 'Only the property owner can view bank details' }; }
    const r: any = await db.execute(sql`SELECT holder_name, bank_name, ifsc, account_last4, verified, updated_at FROM partner_bank_accounts WHERE partner_id = ${link.partnerId}`);
    const row = (Array.isArray(r) ? r : r.rows || [])[0];
    return { success: true, account: row ? { holderName: row.holder_name, bankName: row.bank_name, ifsc: row.ifsc, accountMasked: 'XXXXXX' + row.account_last4, verified: row.verified, updatedAt: row.updated_at } : null };
  })
  .put('/bank-account', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') { set.status = 403; return { success: false, message: 'Only the property owner can change bank details' }; }
    const holder = String(body.holderName || '').trim().replace(/\s+/g, ' ');
    const bank = String(body.bankName || '').trim();
    const ifsc = String(body.ifsc || '').trim().toUpperCase();
    const acct = String(body.accountNumber || '').replace(/\s/g, '');
    if (holder.length < 3 || holder.length > 120) { set.status = 400; return { success: false, message: 'Enter the account holder name as on the bank account' }; }
    if (bank.length < 2) { set.status = 400; return { success: false, message: 'Enter the bank name' }; }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) { set.status = 400; return { success: false, message: 'IFSC must be 11 characters, for example HDFC0001234' }; }
    if (!/^\d{9,18}$/.test(acct)) { set.status = 400; return { success: false, message: 'Account number must be 9 to 18 digits' }; }
    if (acct !== String(body.confirmAccountNumber || '').replace(/\s/g, '')) { set.status = 400; return { success: false, message: 'The two account numbers do not match' }; }
    let enc: string;
    try { enc = encryptField(acct); } catch { set.status = 503; return { success: false, message: 'Bank details cannot be saved right now' }; }
    // Any change resets verification, so a changed account is always re-checked before money moves.
    await db.execute(sql`INSERT INTO partner_bank_accounts (partner_id, holder_name, bank_name, ifsc, account_enc, account_last4, verified, updated_by)
      VALUES (${link.partnerId}, ${holder}, ${bank}, ${ifsc}, ${enc}, ${acct.slice(-4)}, false, ${userId})
      ON CONFLICT (partner_id) DO UPDATE SET holder_name = EXCLUDED.holder_name, bank_name = EXCLUDED.bank_name, ifsc = EXCLUDED.ifsc,
        account_enc = EXCLUDED.account_enc, account_last4 = EXCLUDED.account_last4, verified = false, verified_at = NULL, updated_by = EXCLUDED.updated_by, updated_at = now()`);
    return { success: true, message: 'Bank details saved. Naploo verifies them before the first payout.' };
  }, { body: t.Object({ holderName: t.String(), bankName: t.String(), ifsc: t.String(), accountNumber: t.String(), confirmAccountNumber: t.String() }) })

  // Settlements generated for this property's owner
  .get('/settlements', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') { set.status = 403; return { success: false, message: 'Only the property owner can view settlements' }; }
    const [p] = await db.select({ userId: partners.userId }).from(partners).where(eq(partners.id, link.partnerId));
    const r: any = await db.execute(sql`SELECT id, amount, tds_deducted, net_amount, status, transfer_id, transfer_mode, processed_at, failure_reason, period_start, period_end, created_at
      FROM payouts WHERE user_id = ${p?.userId ?? null} AND payout_type = 'partner' ORDER BY created_at DESC LIMIT 100`);
    return { success: true, settlements: Array.isArray(r) ? r : r.rows || [] };
  })

  // Masked ID record for a booking (staff of the property only)
  .get('/bookings/:id/guest-id', async ({ params, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b || !(await bookingBelongsToPartner(b, link.partnerId))) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    const r: any = await db.execute(sql`SELECT id_type, id_last4, name_on_id, created_at FROM guest_id_checks WHERE booking_id = ${b.id} LIMIT 1`);
    const row = (Array.isArray(r) ? r : r.rows || [])[0];
    return { success: true, onFile: !!row, idType: row?.id_type, idMasked: row ? 'XXXX' + row.id_last4 : undefined, nameOnId: row?.name_on_id, recordedAt: row?.created_at };
  })

  .post('/bookings/:id/check-out', async ({ params, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b || !(await bookingBelongsToPartner(b, link.partnerId))) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    if (b.status !== 'checked_in') { set.status = 409; return { success: false, message: 'Only a checked-in guest can be checked out' }; }
    const [updated] = await db.update(bookings).set({
      status: 'checked_out',
      actualCheckOut: new Date(),
      updatedAt: new Date(),
    }).where(eq(bookings.id, params.id)).returning();
    notifyBookingEvent(params.id, 'checked_out').catch(() => {});
    accrueDistributorShare(db, params.id).catch((e: any) => console.error('distributor accrual failed', e?.message));
    return { success: true, booking: updated };
  })

  // Desk check of a guest's unlock code (booking number + 6 digit code)
  .post('/unlock/verify', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const [b] = await db.select().from(bookings).where(eq(bookings.bookingNumber, body.bookingNumber.trim().toUpperCase()));
    if (!b || !(await bookingBelongsToPartner(b, link.partnerId))) { set.status = 404; return { success: false, message: 'Booking not found at this property' }; }
    const r = checkUnlockCode(b as any, body.code);
    const enriched = (await withGuestAndUnit([b]))[0];
    return { success: r.ok, valid: r.ok, message: r.ok ? 'Code is valid' : r.reason, booking: r.ok ? enriched : undefined };
  }, { body: t.Object({ bookingNumber: t.String(), code: t.String() }) })

  // ═══ Housekeeping ════════════════════════════════════════════
  .post('/housekeeping/status', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const [row] = await db.insert(housekeepingStatus).values({
      partnerId: link.partnerId,
      roomId: body.roomId || null,
      podId: body.podId || null,
      status: body.status as any,
      note: body.note,
      updatedBy: userId,
    }).returning();
    return { success: true, status: row };
  }, {
    body: t.Object({
      roomId: t.Optional(t.String()),
      podId: t.Optional(t.String()),
      status: t.Union([
        t.Literal('vacant_clean'), t.Literal('vacant_dirty'), t.Literal('occupied'),
        t.Literal('inspected'), t.Literal('out_of_order'), t.Literal('maintenance'),
      ]),
      note: t.Optional(t.String()),
    }),
  })

  .get('/housekeeping/board', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }

    // For each room: latest status (or "vacant_clean" default)
    const partnerRooms = await db.select().from(rooms).where(eq(rooms.partnerId, link.partnerId));
    const partnerSets = await db.select().from(podSets).where(eq(podSets.partnerId, link.partnerId));
    const setIds = partnerSets.map((s) => s.id);
    const partnerPods = await db
      .select()
      .from(pods)
      .where(or(eq(pods.partnerId, link.partnerId), setIds.length ? inArray(pods.podSetId, setIds) : eq(pods.partnerId, link.partnerId)));

    const latestStatus = await db
      .select()
      .from(housekeepingStatus)
      .where(eq(housekeepingStatus.partnerId, link.partnerId))
      .orderBy(desc(housekeepingStatus.updatedAt));

    const roomStatusMap = new Map<string, string>();
    const podStatusMap = new Map<string, string>();
    for (const s of latestStatus) {
      if (s.roomId && !roomStatusMap.has(s.roomId)) roomStatusMap.set(s.roomId, s.status);
      if (s.podId && !podStatusMap.has(s.podId)) podStatusMap.set(s.podId, s.status);
    }

    return {
      success: true,
      rooms: partnerRooms.map((r) => ({
        id: r.id, number: r.roomNumber, type: r.roomType,
        floor: r.floor, status: roomStatusMap.get(r.id) || 'vacant_clean',
      })),
      podSets: partnerSets.map((s) => ({
        id: s.id, setNumber: s.setNumber, floor: s.floor,
        status: 'vacant_clean', // pod-level status pending
      })),
      standalonePods: partnerPods
        .filter((p) => !p.podSetId || p.isStandalone)
        .map((p) => ({
          id: p.id,
          podNumber: p.podNumber,
          displayName: p.displayName,
          podType: p.podType,
          maxOccupancy: p.maxOccupancy,
          status: podStatusMap.get(p.id) || 'vacant_clean',
        })),
    };
  })

  // ═══ Staff management (Owner only) ═══════════════════════════
  .get('/staff', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const rows = await db
      .select({
        id: staff.id, role: staff.role, status: staff.status,
        userId: staff.userId, phone: users.phone, email: users.email,
        firstName: users.firstName, lastName: users.lastName,
        createdAt: staff.createdAt,
      })
      .from(staff)
      .innerJoin(users, eq(users.id, staff.userId))
      .where(eq(staff.partnerId, link.partnerId));
    return { success: true, count: rows.length, staff: rows };
  })

  .post('/staff/invite', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') {
      set.status = 403;
      return { success: false, message: 'Only the owner can invite staff' };
    }
    // Upsert user by phone (without password — they OTP login)
    const newUserId = await upsertWalkInCustomer({ phone: body.phone, name: body.name, email: body.email });
    // Promote role
    await db.update(users).set({ role: 'partner' as any, updatedAt: new Date() }).where(eq(users.id, newUserId));
    // Add to staff
    const [existing] = await db.select().from(staff).where(and(eq(staff.partnerId, link.partnerId), eq(staff.userId, newUserId)));
    if (existing) {
      const [updated] = await db.update(staff).set({
        role: body.role as any,
        status: 'active',
        updatedAt: new Date(),
      }).where(eq(staff.id, existing.id)).returning();
      return { success: true, staff: updated, existed: true };
    }
    const [created] = await db.insert(staff).values({
      partnerId: link.partnerId,
      userId: newUserId,
      role: body.role as any,
      status: 'active',
      invitedBy: userId,
      invitedAt: new Date(),
      acceptedAt: new Date(),
    }).returning();
    return { success: true, staff: created };
  }, {
    body: t.Object({
      phone: t.String(),
      name: t.Optional(t.String()),
      email: t.Optional(t.String()),
      role: t.Union([t.Literal('owner'), t.Literal('manager'), t.Literal('front_desk')]),
    }),
  })

  .patch('/staff/:id', async ({ params, body, headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') {
      set.status = 403;
      return { success: false, message: 'Only the owner can modify staff' };
    }
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (body.role !== undefined) update.role = body.role;
    if (body.status !== undefined) update.status = body.status;
    const [updated] = await db.update(staff).set(update as any).where(eq(staff.id, params.id)).returning();
    if (!updated) { set.status = 404; return { success: false, message: 'Staff not found' }; }
    return { success: true, staff: updated };
  }, {
    body: t.Object({
      role: t.Optional(t.Union([t.Literal('owner'), t.Literal('manager'), t.Literal('front_desk')])),
      status: t.Optional(t.Union([t.Literal('active'), t.Literal('suspended'), t.Literal('removed')])),
    }),
  })

  // ═══ Tax configuration ═══════════════════════════════════════
  .get('/taxes', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const rows = await db.select().from(taxesConfig).where(eq(taxesConfig.partnerId, link.partnerId));
    return { success: true, count: rows.length, taxes: rows };
  })

  .post('/taxes', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role !== 'owner') {
      set.status = 403;
      return { success: false, message: 'Only the owner can configure taxes' };
    }
    const [created] = await db.insert(taxesConfig).values({
      partnerId: link.partnerId,
      name: body.name,
      kind: body.kind as any,
      percent: String(body.percent),
      appliesTo: body.appliesTo as any,
      hsnCode: body.hsnCode || null,
      isInclusive: body.isInclusive ?? false,
    }).returning();
    return { success: true, tax: created };
  }, {
    body: t.Object({
      name: t.String(),
      kind: t.Union([t.Literal('gst'), t.Literal('service'), t.Literal('cess'), t.Literal('tcs')]),
      percent: t.Number(),
      appliesTo: t.Union([t.Literal('room'), t.Literal('fnb'), t.Literal('service'), t.Literal('all')]),
      hsnCode: t.Optional(t.String()),
      isInclusive: t.Optional(t.Boolean()),
    }),
  })

  // ═══ Services (extras) ═══════════════════════════════════════
  .get('/services', async ({ headers, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link) { set.status = 403; return { success: false, message: 'Partner access required' }; }
    const rows = await db.select().from(services).where(eq(services.partnerId, link.partnerId));
    return { success: true, count: rows.length, services: rows };
  })

  .post('/services', async ({ headers, body, set }) => {
    const userId = headers['x-user-id'] as string | undefined;
    if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    const link = await resolvePartnerForUser(userId);
    if (!link || link.role === 'front_desk') {
      set.status = 403;
      return { success: false, message: 'Manager or owner required' };
    }
    const [created] = await db.insert(services).values({
      partnerId: link.partnerId,
      name: body.name,
      kind: body.kind as any,
      price: String(body.price),
      taxable: body.taxable ?? true,
      isPerNight: body.isPerNight ?? false,
      isPerPerson: body.isPerPerson ?? false,
    }).returning();
    return { success: true, service: created };
  }, {
    body: t.Object({
      name: t.String(),
      kind: t.Union([
        t.Literal('extra_bed'), t.Literal('breakfast'), t.Literal('laundry'),
        t.Literal('spa'), t.Literal('taxi'), t.Literal('tour'),
        t.Literal('minibar'), t.Literal('other'),
      ]),
      price: t.Number(),
      taxable: t.Optional(t.Boolean()),
      isPerNight: t.Optional(t.Boolean()),
      isPerPerson: t.Optional(t.Boolean()),
    }),
  });

const extendedApp = registerErp(registerQlo3(registerQlo2(registerQloParity(registerApiKeys(registerExtensions(app))))));
extendedApp.listen({
  hostname: process.env.PMS_SERVICE_HOST || '127.0.0.1',
  port: Number(process.env.PMS_SERVICE_PORT || 3012),
});

console.log(`🏨 Naploo PMS Service running at http://localhost:${app.server?.port}`);

export type App = typeof app;
