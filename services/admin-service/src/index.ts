import { Elysia, t } from 'elysia';
import { registerAdminQlo } from "./qlo-parity";
import { decryptField } from "../../_shared/secret";
import { MODELS, isModelKey, feeFor, ensureModelColumns } from "../../_shared/models";
import { registerPublicSupport } from "./public-support";
import { registerAdminQlo2 } from "./qlo2";
import { registerAdminTeam } from "./team";
import { registerAdminDistributors } from './distributors';
import { registerAdminMinFee, planShortfall, commitShortfall } from './minfee';
import { registerAdminErp } from "./erp-rollup";
import { cors } from '@elysiajs/cors';
import { db } from '@naploo/db';
import { users, partners, bookings, payments, payouts, rooms, pods, podSets, investors } from '@naploo/db/schema';
import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';

const PAYMENT = process.env.PAYMENT_SERVICE_URL || 'http://127.0.0.1:3003';
ensureModelColumns(db).catch((e: any) => console.error('model columns init failed', e?.message));

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function monthBounds() {
  const now = new Date();
  return {
    start: new Date(now.getFullYear(), now.getMonth(), 1),
    end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
  };
}

function shapePodCatalogue(row: any) {
  return {
    id: row.id,
    key: row.catalogue_key,
    series: row.series,
    name: row.name,
    code: row.code,
    podType: row.pod_type,
    layout: row.layout,
    occupancy: Number(row.occupancy),
    dimensions: row.dimensions,
    material: row.material,
    basePrice: Number(row.base_price),
    setPrice: Number(row.set_price),
    isActive: row.is_active,
    sortOrder: Number(row.sort_order ?? 0),
  };
}

// Gateway mounts this at /api/v1/admin/* (admin role enforced there) and
// strips the /admin prefix, so handlers see /users, /partners, etc.
const appBase = new Elysia()
  .use(cors({ origin: true, credentials: true }))

  .get('/health', () => ({ status: 'healthy', service: 'admin-service', timestamp: new Date().toISOString() }))

  .get('/pod-catalogue', async () => {
    const rows = await db.execute(sql`
      SELECT * FROM pod_catalogue
      ORDER BY is_active DESC, sort_order ASC, series ASC, name ASC
    `);
    return { success: true, models: (rows as any[]).map(shapePodCatalogue) };
  })

  .post('/pod-catalogue', async ({ body }) => {
    const b = body as any;
    const rows = await db.execute(sql`
      INSERT INTO pod_catalogue (catalogue_key, series, name, code, pod_type, layout, occupancy, dimensions, material, base_price, set_price, is_active, sort_order)
      VALUES (
        ${b.key || `${String(b.code || 'pod').toLowerCase()}-${Date.now()}`}, ${b.series}, ${b.name}, ${b.code}, ${b.podType}, ${b.layout},
        ${Number(b.occupancy || 1)}, ${b.dimensions}, ${b.material}, ${Number(b.basePrice || 0)}, ${Number(b.setPrice || 0)},
        ${b.isActive !== false}, ${Number(b.sortOrder || 999)}
      )
      ON CONFLICT (catalogue_key) DO UPDATE SET
        series = EXCLUDED.series,
        name = EXCLUDED.name,
        code = EXCLUDED.code,
        pod_type = EXCLUDED.pod_type,
        layout = EXCLUDED.layout,
        occupancy = EXCLUDED.occupancy,
        dimensions = EXCLUDED.dimensions,
        material = EXCLUDED.material,
        base_price = EXCLUDED.base_price,
        set_price = EXCLUDED.set_price,
        is_active = EXCLUDED.is_active,
        sort_order = EXCLUDED.sort_order,
        updated_at = NOW()
      RETURNING *
    `);
    return { success: true, model: shapePodCatalogue((rows as any[])[0]) };
  })

  .patch('/pod-catalogue/:id', async ({ params, body, set }) => {
    const b = body as any;
    const rows = await db.execute(sql`
      UPDATE pod_catalogue SET
        series = COALESCE(${b.series ?? null}, series),
        name = COALESCE(${b.name ?? null}, name),
        code = COALESCE(${b.code ?? null}, code),
        pod_type = COALESCE(${b.podType ?? null}, pod_type),
        layout = COALESCE(${b.layout ?? null}, layout),
        occupancy = COALESCE(${b.occupancy == null ? null : Number(b.occupancy)}, occupancy),
        dimensions = COALESCE(${b.dimensions ?? null}, dimensions),
        material = COALESCE(${b.material ?? null}, material),
        base_price = COALESCE(${b.basePrice == null ? null : Number(b.basePrice)}, base_price),
        set_price = COALESCE(${b.setPrice == null ? null : Number(b.setPrice)}, set_price),
        is_active = COALESCE(${b.isActive ?? null}, is_active),
        sort_order = COALESCE(${b.sortOrder == null ? null : Number(b.sortOrder)}, sort_order),
        updated_at = NOW()
      WHERE id = ${params.id}
      RETURNING *
    `);
    const row = (rows as any[])[0];
    if (!row) { set.status = 404; return { success: false, message: 'Pod catalogue model not found' }; }
    return { success: true, model: shapePodCatalogue(row) };
  })

  .delete('/pod-catalogue/:id', async ({ params }) => {
    await db.execute(sql`UPDATE pod_catalogue SET is_active = FALSE, updated_at = NOW() WHERE id = ${params.id}`);
    return { success: true };
  })

  // ─── Users ──────────────────────────────────────────────────
  .get('/users', async ({ query }) => {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt));
    const filtered = (query as any).role ? rows.filter((u) => u.role === (query as any).role) : rows;
    const safe = filtered.map((u) => ({
      id: u.id,
      phone: u.phone,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      role: u.role,
      status: u.status,
      kycStatus: u.kycStatus,
      city: u.city,
      createdAt: u.createdAt,
    }));
    return { success: true, count: safe.length, users: safe };
  })

  .patch('/users/:id/status', async ({ params, body, set }) => {
    const [updated] = await db.update(users).set({ status: body.status as any, updatedAt: new Date() }).where(eq(users.id, params.id)).returning();
    if (!updated) {
      set.status = 404;
      return { success: false, message: 'User not found' };
    }
    return { success: true, user: { id: updated.id, status: updated.status } };
  }, { body: t.Object({ status: t.Union([t.Literal('pending'), t.Literal('active'), t.Literal('suspended'), t.Literal('blocked')]) }) })

  // ─── Partners (approve / suspend) ───────────────────────────
  .get('/partners', async () => {
    const rows = await db.select().from(partners).orderBy(desc(partners.createdAt));
    return { success: true, count: rows.length, partners: rows };
  })

  .post('/partners/:id/approve', async ({ params, headers, set }) => {
    const verifiedBy = (headers['x-user-id'] as string) || null;
    const [updated] = await db
      .update(partners)
      .set({ status: 'active', verifiedAt: new Date(), verifiedBy, updatedAt: new Date() })
      .where(eq(partners.id, params.id))
      .returning();
    if (!updated) {
      set.status = 404;
      return { success: false, message: 'Partner not found' };
    }
    return { success: true, partner: { id: updated.id, status: updated.status } };
  })

  .post('/partners/:id/suspend', async ({ params, set }) => {
    const [updated] = await db.update(partners).set({ status: 'suspended', updatedAt: new Date() }).where(eq(partners.id, params.id)).returning();
    if (!updated) {
      set.status = 404;
      return { success: false, message: 'Partner not found' };
    }
    return { success: true, partner: { id: updated.id, status: updated.status } };
  })

  // Turn a property back on (only for ones that were approved before and then suspended)
  .post('/partners/:id/activate', async ({ params, set }) => {
    const [updated] = await db.update(partners).set({ status: 'active', updatedAt: new Date() }).where(and(eq(partners.id, params.id), eq(partners.status, 'suspended'))).returning();
    if (!updated) {
      set.status = 404;
      return { success: false, message: 'Partner not found or not suspended' };
    }
    return { success: true, partner: { id: updated.id, status: updated.status } };
  })

  // ─── Bookings (all, enriched) ───────────────────────────────
  .get('/bookings', async ({ query }) => {
    const rows = await db.select().from(bookings).orderBy(desc(bookings.createdAt)).limit(Number((query as any).limit) || 200);
    // enrich with hotel name
    const roomIds = [...new Set(rows.map((b) => b.roomId).filter(Boolean))] as string[];
    const podIds = [...new Set(rows.map((b) => b.podId).filter(Boolean))] as string[];
    const roomRows = roomIds.length ? await db.select().from(rooms).where(inArray(rooms.id, roomIds)) : [];
    const podRows = podIds.length ? await db.select().from(pods).where(inArray(pods.id, podIds)) : [];
    const setRows = await db.select().from(podSets);
    const partnerRows = await db.select().from(partners);
    const pName = (pid?: string) => partnerRows.find((p) => p.id === pid)?.businessName;
    const enriched = rows.map((b) => {
      let hotel: string | undefined;
      if (b.roomId) hotel = pName(roomRows.find((r) => r.id === b.roomId)?.partnerId);
      else if (b.podId) {
        const setId = podRows.find((p) => p.id === b.podId)?.podSetId;
        hotel = pName(setRows.find((s) => s.id === setId)?.partnerId);
      }
      return { ...b, hotelName: hotel || '-' };
    });
    return { success: true, count: enriched.length, bookings: enriched };
  })

  // ─── Payments & payouts ─────────────────────────────────────
  .get('/payments', async () => {
    const rows = await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200);
    return { success: true, count: rows.length, payments: rows };
  })

  .get('/payouts', async () => {
    const rows = await db.select().from(payouts).orderBy(desc(payouts.createdAt)).limit(200);
    return { success: true, count: rows.length, payouts: rows };
  })

  .post('/payments/:id/refund', async ({ params, body, headers, set }) => {
    const res = await fetch(`${PAYMENT}/payments/${params.id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: body.amount,
        reason: body.reason || 'Admin initiated refund',
        source: body.source || 'admin_manual',
        initiatedBy: headers['x-user-id'] || null,
        initiatedByRole: headers['x-user-role'] || 'admin',
      }),
    });
    const data = await res.json().catch(async () => ({ message: await res.text() }));
    set.status = res.status;
    return data;
  }, {
    body: t.Object({
      amount: t.Optional(t.Number()),
      reason: t.Optional(t.String()),
      source: t.Optional(t.String()),
    }),
  })

  .post('/payouts/generate-partner-settlements', async ({ body }) => {
    const input = body || {};
    const defaults = monthBounds();
    const periodStart = input.periodStart ? new Date(input.periodStart) : defaults.start;
    const periodEnd = input.periodEnd ? new Date(input.periodEnd) : defaults.end;
    const tdsPercent = input.tdsPercent ?? 0;

    const bookingRows = await db
      .select()
      .from(bookings)
      .where(and(eq(bookings.status, 'checked_out'), gte(bookings.checkOut, periodStart), lte(bookings.checkOut, periodEnd)));
    if (!bookingRows.length) return { success: true, created: 0, skipped: 0, payouts: [] };

    const bookingIds = bookingRows.map((b) => b.id);
    const paidRows = await db.select().from(payments).where(and(inArray(payments.bookingId, bookingIds), eq(payments.status, 'completed')));
    const paidBookingIds = new Set(paidRows.map((p) => p.bookingId).filter(Boolean));
    const payableBookings = bookingRows.filter((b) => paidBookingIds.has(b.id));

    const roomIds = [...new Set(payableBookings.map((b) => b.roomId).filter(Boolean))] as string[];
    const podIds = [...new Set(payableBookings.map((b) => b.podId).filter(Boolean))] as string[];
    const roomRows = roomIds.length ? await db.select().from(rooms).where(inArray(rooms.id, roomIds)) : [];
    const podRows = podIds.length ? await db.select().from(pods).where(inArray(pods.id, podIds)) : [];
    const setRows = await db.select().from(podSets);
    const partnerRows = await db.select().from(partners);
    const modelRows: any = await db.execute(sql`SELECT id, operating_model FROM pod_sets WHERE operating_model IS NOT NULL`);
    const modelBySet = new Map<string, string>((Array.isArray(modelRows) ? modelRows : modelRows.rows || []).map((r: any) => [r.id, r.operating_model]));
    const existing = await db.select().from(payouts).where(and(eq(payouts.payoutType, 'partner'), gte(payouts.periodStart, periodStart), lte(payouts.periodEnd, periodEnd)));
    const existingUsers = new Set(existing.map((p) => p.userId));

    const totals = new Map<string, number>();
    for (const booking of payableBookings) {
      let payoutUserId: string | null = null;
      let amount = 0;
      if (booking.roomId) {
        const room = roomRows.find((r) => r.id === booking.roomId);
        const partner = partnerRows.find((p) => p.id === room?.partnerId);
        payoutUserId = partner?.userId || null;
        amount = Number(booking.ownerShare);
      } else if (booking.podId) {
        const pod = podRows.find((p) => p.id === booking.podId);
        const set = setRows.find((s) => s.id === pod?.podSetId);
        const partner = partnerRows.find((p) => p.id === set?.partnerId);
        // Naploo-owned pods run by the hotel (COFO) or hosted at the hotel (COCO) pay the hotel its share too.
        const model = set ? modelBySet.get(set.id) : undefined;
        if (set?.ownership === 'partner' || (set?.ownership === 'naploo' && (model === 'cofo' || model === 'coco'))) {
          payoutUserId = set.ownerId || partner?.userId || null;
          amount = Number(booking.ownerShare);
        } else if (Number(booking.partnerCommission || 0) > 0) {
          payoutUserId = partner?.userId || null;
          amount = Number(booking.partnerCommission);
        }
      }
      if (!payoutUserId || amount <= 0) continue;
      totals.set(payoutUserId, round2((totals.get(payoutUserId) || 0) + amount));
    }

    const created = [];
    let skipped = 0;
    for (const [userId, amount] of totals) {
      if (existingUsers.has(userId)) { skipped += 1; continue; }
      await db.transaction(async (tx) => {
        // Minimum monthly fee shortfall (FOCO) comes out of the hotel's payout, never below zero.
        const plan = await planShortfall(tx, 'partner', userId, amount);
        const payable = round2(amount - plan.deducted);
        const tdsDeducted = round2(payable * (tdsPercent / 100));
        const [payout] = await tx.insert(payouts).values({
          userId,
          payoutType: 'partner',
          amount: String(payable),
          tdsDeducted: String(tdsDeducted),
          netAmount: String(round2(payable - tdsDeducted)),
          status: payable > 0 ? 'pending' : 'completed',
          periodStart,
          periodEnd,
        }).returning();
        await commitShortfall(tx, plan.allocations, payout.id);
        created.push(payout);
      });
    }

    return { success: true, created: created.length, skipped, payouts: created };
  }, {
    body: t.Optional(t.Object({
      periodStart: t.Optional(t.String()),
      periodEnd: t.Optional(t.String()),
      tdsPercent: t.Optional(t.Number()),
    })),
  })

  // ─── Operating models (who earns what on a pod booking) ───
  .get('/pod-models', async () => {
    const r: any = await db.execute(sql`SELECT s.id, s.set_number, s.ownership::text AS ownership, s.operating_model, s.platform_fee_percent, s.installed_at, s.distributor_id, p.business_name
      FROM pod_sets s LEFT JOIN partners p ON p.id = s.partner_id ORDER BY p.business_name, s.set_number LIMIT 500`);
    return {
      success: true,
      models: Object.values(MODELS),
      podSets: (Array.isArray(r) ? r : r.rows || []).map((x: any) => ({ ...x, effectiveFee: feeFor(x.operating_model, x.platform_fee_percent) })),
    };
  })

  .put('/pod-sets/:id/model', async ({ params, body, set }) => {
    if (body.model !== null && !isModelKey(body.model)) { set.status = 400; return { success: false, message: 'Unknown model' }; }
    if (body.model === null) {
      await db.execute(sql`UPDATE pod_sets SET operating_model = NULL, platform_fee_percent = NULL WHERE id = ${params.id}`);
      return { success: true, fee: feeFor(null) };
    }
    const m = MODELS[body.model as keyof typeof MODELS];
    if (body.feePercent != null && (body.feePercent < m.minFee || body.feePercent > m.maxFee)) {
      set.status = 400;
      return { success: false, message: `${m.label} fee must be between ${m.minFee}% and ${m.maxFee}%` };
    }
    const fee = feeFor(body.model, body.feePercent);
    const r: any = await db.execute(sql`UPDATE pod_sets SET operating_model = ${body.model}, platform_fee_percent = ${fee} WHERE id = ${params.id} RETURNING id`);
    if (!(Array.isArray(r) ? r : r.rows || []).length) { set.status = 404; return { success: false, message: 'Pod set not found' }; }
    return { success: true, model: body.model, fee };
  }, { body: t.Object({ model: t.Union([t.String(), t.Null()]), feePercent: t.Optional(t.Number()) }) })

  // Investor settlements: every unsettled investor earning up to periodEnd is rolled into one payout per investor.
  .post('/payouts/generate-investor-settlements', async ({ body }) => {
    const input = body || {};
    const periodEnd = input.periodEnd ? new Date(input.periodEnd) : monthBounds().end;
    const tdsPercent = input.tdsPercent ?? 0;
    const minAmount = input.minAmount ?? 0;
    const due: any = await db.execute(sql`
      SELECT inv.id AS investor_id, inv.user_id, SUM(e.investor_share)::float AS amount, MIN(e.created_at) AS first_at, COUNT(*)::int AS n
      FROM investment_earnings e
      JOIN investments i ON i.id = e.investment_id
      JOIN investors inv ON inv.id = i.investor_id
      WHERE e.is_paid_out = false AND e.created_at <= ${periodEnd.toISOString()}::timestamptz
      GROUP BY inv.id, inv.user_id`);
    const created: any[] = [];
    let skipped = 0;
    for (const d of (Array.isArray(due) ? due : due.rows || [])) {
      const amount = round2(Number(d.amount));
      if (amount <= 0 || amount < minAmount) { skipped += 1; continue; }
      await db.transaction(async (tx) => {
        // Minimum monthly fee shortfall (pod owner lease) comes out of the payout, never below zero.
        const plan = await planShortfall(tx, 'investor', d.user_id, amount);
        const payable = round2(amount - plan.deducted);
        const tdsDeducted = round2(payable * (tdsPercent / 100));
        const [payout] = await tx.insert(payouts).values({
          userId: d.user_id,
          payoutType: 'investor',
          amount: String(payable),
          tdsDeducted: String(tdsDeducted),
          netAmount: String(round2(payable - tdsDeducted)),
          status: payable > 0 ? 'pending' : 'completed',
          periodStart: new Date(d.first_at),
          periodEnd,
        }).returning();
        await commitShortfall(tx, plan.allocations, payout.id);
        await tx.execute(sql`UPDATE investment_earnings SET is_paid_out = true, payout_id = ${payout.id}
          WHERE is_paid_out = false AND created_at <= ${periodEnd.toISOString()}::timestamptz
            AND investment_id IN (SELECT id FROM investments WHERE investor_id = ${d.investor_id})`);
        created.push(payout);
      });
    }
    return { success: true, created: created.length, skipped, payouts: created };
  }, {
    body: t.Optional(t.Object({
      periodEnd: t.Optional(t.String()),
      tdsPercent: t.Optional(t.Number()),
      minAmount: t.Optional(t.Number()),
    })),
  })

  .post('/investors/:id/bank-verified', async ({ params, body, set }) => {
    const r: any = await db.execute(sql`UPDATE investor_bank_accounts SET verified = ${body.verified}, verified_at = ${body.verified ? sql`now()` : null} WHERE investor_id = ${params.id} RETURNING investor_id`);
    if (!(Array.isArray(r) ? r : r.rows || []).length) { set.status = 404; return { success: false, message: 'No bank details on file' }; }
    return { success: true };
  }, { body: t.Object({ verified: t.Boolean() }) })

  // Bank details for one payout (admin only, via the gateway). Full number is decrypted only here.
  .get('/payouts/:id/bank', async ({ params, set }) => {
    const pt: any = await db.execute(sql`SELECT payout_type FROM payouts WHERE id = ${params.id} LIMIT 1`);
    const ptype = (Array.isArray(pt) ? pt : pt.rows || [])[0]?.payout_type;
    if (ptype === 'investor') {
      const ir: any = await db.execute(sql`SELECT b.holder_name, b.bank_name, b.ifsc, b.account_enc, b.verified, b.investor_id
        FROM payouts p JOIN investors inv ON inv.user_id = p.user_id JOIN investor_bank_accounts b ON b.investor_id = inv.id WHERE p.id = ${params.id} LIMIT 1`);
      const irow = (Array.isArray(ir) ? ir : ir.rows || [])[0];
      if (!irow) { set.status = 404; return { success: false, message: 'This investor has not added bank details' }; }
      let acct: string | null = null;
      try { acct = decryptField(irow.account_enc); } catch { /* key missing or changed */ }
      return { success: true, holderName: irow.holder_name, bankName: irow.bank_name, ifsc: irow.ifsc, accountNumber: acct, verified: irow.verified, investorId: irow.investor_id, payoutType: 'investor' };
    }
    if (ptype === 'team') {
      const tr: any = await db.execute(sql`SELECT b.holder_name, b.bank_name, b.ifsc, b.account_enc, b.verified, b.member_id
        FROM payouts p JOIN sales_team_members m ON m.user_id = p.user_id JOIN team_bank_accounts b ON b.member_id = m.id WHERE p.id = ${params.id} LIMIT 1`);
      const trow = (Array.isArray(tr) ? tr : tr.rows || [])[0];
      if (!trow) { set.status = 404; return { success: false, message: 'This team member has no bank details on file' }; }
      let tacct: string | null = null;
      try { tacct = decryptField(trow.account_enc); } catch { /* key missing or changed */ }
      return { success: true, holderName: trow.holder_name, bankName: trow.bank_name, ifsc: trow.ifsc, accountNumber: tacct, verified: trow.verified, memberId: trow.member_id, payoutType: 'team' };
    }
    const r: any = await db.execute(sql`SELECT b.holder_name, b.bank_name, b.ifsc, b.account_enc, b.account_last4, b.verified, b.partner_id
      FROM payouts p JOIN partners pr ON pr.user_id = p.user_id JOIN partner_bank_accounts b ON b.partner_id = pr.id WHERE p.id = ${params.id} LIMIT 1`);
    const row = (Array.isArray(r) ? r : r.rows || [])[0];
    if (!row) { set.status = 404; return { success: false, message: 'This partner has not added bank details' }; }
    let accountNumber: string | null = null;
    try { accountNumber = decryptField(row.account_enc); } catch { /* key missing or changed */ }
    return { success: true, holderName: row.holder_name, bankName: row.bank_name, ifsc: row.ifsc, accountNumber, verified: row.verified, partnerId: row.partner_id, payoutType: 'partner' };
  })

  .post('/partners/:id/bank-verified', async ({ params, body, set }) => {
    const r: any = await db.execute(sql`UPDATE partner_bank_accounts SET verified = ${body.verified}, verified_at = ${body.verified ? sql`now()` : null} WHERE partner_id = ${params.id} RETURNING partner_id`);
    if (!(Array.isArray(r) ? r : r.rows || []).length) { set.status = 404; return { success: false, message: 'No bank details on file' }; }
    return { success: true };
  }, { body: t.Object({ verified: t.Boolean() }) })

  .post('/payouts/:id/process', async ({ params, body, set }) => {
    const status = body.status || 'processing';
    if (status === 'processing' || status === 'completed') {
      const chk: any = await db.execute(sql`SELECT b.verified FROM payouts p JOIN partners pr ON pr.user_id = p.user_id LEFT JOIN partner_bank_accounts b ON b.partner_id = pr.id WHERE p.id = ${params.id} AND p.payout_type = 'partner' LIMIT 1`);
      const row = (Array.isArray(chk) ? chk : chk.rows || [])[0];
      if (row && !row.verified) { set.status = 409; return { success: false, message: 'Partner bank details are missing or not verified yet' }; }
      const ichk: any = await db.execute(sql`SELECT b.verified FROM payouts p JOIN investors inv ON inv.user_id = p.user_id LEFT JOIN investor_bank_accounts b ON b.investor_id = inv.id WHERE p.id = ${params.id} AND p.payout_type = 'investor' LIMIT 1`);
      const irow = (Array.isArray(ichk) ? ichk : ichk.rows || [])[0];
      if (irow && !irow.verified) { set.status = 409; return { success: false, message: 'Investor bank details are missing or not verified yet' }; }
      const tchk: any = await db.execute(sql`SELECT b.verified FROM payouts p JOIN sales_team_members m ON m.user_id = p.user_id LEFT JOIN team_bank_accounts b ON b.member_id = m.id WHERE p.id = ${params.id} AND p.payout_type = 'team' LIMIT 1`);
      const trow = (Array.isArray(tchk) ? tchk : tchk.rows || [])[0];
      if (trow && !trow.verified) { set.status = 409; return { success: false, message: 'Team member bank details are missing or not verified yet' }; }
    }
    const [updated] = await db.update(payouts).set({
      status: status as any,
      transferId: body.transferId ?? null,
      transferMode: body.transferMode ?? 'manual_bank_transfer',
      failureReason: body.failureReason ?? null,
      processedAt: ['completed', 'failed'].includes(status) ? new Date() : null,
      updatedAt: new Date(),
    }).where(eq(payouts.id, params.id)).returning();
    if (!updated) {
      set.status = 404;
      return { success: false, message: 'Payout not found' };
    }
    if (updated.payoutType === 'team' && status === 'failed') {
      await db.execute(sql`UPDATE team_commission_entries SET status = 'accrued', payout_id = NULL WHERE payout_id = ${updated.id}`);
    }
    if (updated.payoutType === 'investor') {
      if (status === 'completed') {
        await db.execute(sql`UPDATE investment_earnings SET paid_out_at = now() WHERE payout_id = ${updated.id}`);
      } else if (status === 'failed') {
        // Release the earnings so the next settlement run picks them up again.
        await db.execute(sql`UPDATE investment_earnings SET is_paid_out = false, payout_id = NULL, paid_out_at = NULL WHERE payout_id = ${updated.id}`);
      }
    }
    return { success: true, payout: updated };
  }, {
    body: t.Object({
      status: t.Optional(t.Union([t.Literal('processing'), t.Literal('completed'), t.Literal('failed')])) ,
      transferId: t.Optional(t.String()),
      transferMode: t.Optional(t.String()),
      failureReason: t.Optional(t.String()),
    }),
  })

  // ─── Investors (approve) ────────────────────────────────────
  .get('/investors', async () => {
    const rows = await db.select().from(investors).orderBy(desc(investors.createdAt));
    return { success: true, count: rows.length, investors: rows };
  })

  .post('/investors/:id/approve', async ({ params, headers, set }) => {
    const approvedBy = (headers['x-user-id'] as string) || null;
    const [updated] = await db
      .update(investors)
      .set({ status: 'approved', approvedAt: new Date(), approvedBy, updatedAt: new Date() })
      .where(eq(investors.id, params.id))
      .returning();
    if (!updated) {
      set.status = 404;
      return { success: false, message: 'Investor not found' };
    }
    return { success: true, investor: { id: updated.id, status: updated.status } };
  })

  ;
const app = registerAdminErp(registerAdminMinFee(registerAdminDistributors(registerAdminTeam(registerAdminQlo2(registerAdminQlo(registerPublicSupport(appBase))))))).listen({
    hostname: process.env.ADMIN_SERVICE_HOST || '127.0.0.1',
    port: Number(process.env.ADMIN_SERVICE_PORT || 3011),
  });

console.log(`🛡️  Naploo Admin Service running at http://localhost:${app.server?.port}`);

export type App = typeof app;
