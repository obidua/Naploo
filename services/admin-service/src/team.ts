// Admin side of the sales team: members, pod attribution, hardware commission, monthly settlement.
// Rules and rates: docs/sales-team-commission.md (shared logic in _shared/team.ts).
import { t } from 'elysia';
import { db } from '@naploo/db';
import { payouts } from '@naploo/db/schema';
import { sql } from 'drizzle-orm';
import { encryptField } from '../../_shared/secret';
import { ensureTeamTables, addHardwareCommission, ROLES, CLAWBACK_DAYS, HARDWARE_PCT, TAIL_PCT, TAIL_MONTHS } from '../../_shared/team';

ensureTeamTables(db).catch((e: any) => console.error('team tables init failed', e?.message));

const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);
const round2 = (n: number) => Math.round(n * 100) / 100;
const PARENT_ROLE: Record<string, string | null> = { executive: 'coordinator', coordinator: 'leader', leader: null };

export function registerAdminTeam(app: any) {
  return app
    .get('/team', async () => {
      const members = rows(await db.execute(sql`
        SELECT m.*, 
          COALESCE(SUM(e.amount) FILTER (WHERE e.status = 'accrued'), 0)::float AS accrued,
          COALESCE(SUM(e.amount) FILTER (WHERE e.status = 'paid'), 0)::float AS paid,
          (SELECT verified FROM team_bank_accounts b WHERE b.member_id = m.id) AS bank_verified
        FROM sales_team_members m LEFT JOIN team_commission_entries e ON e.member_id = m.id
        GROUP BY m.id ORDER BY m.role DESC, m.name`));
      return { success: true, rates: { hardware: HARDWARE_PCT, tail: TAIL_PCT, tailMonths: TAIL_MONTHS }, members };
    })

    .post('/team/members', async ({ body, set }: any) => {
      if (!ROLES.includes(body.role)) { set.status = 400; return { success: false, message: 'Role must be executive, coordinator or leader' }; }
      const wantParent = PARENT_ROLE[body.role];
      if (wantParent) {
        const p = rows(await db.execute(sql`SELECT role FROM sales_team_members WHERE id = ${body.parentId ?? null} AND active = true`))[0];
        if (!p || p.role !== wantParent) { set.status = 400; return { success: false, message: `A ${body.role} reports to an active ${wantParent}` }; }
      } else if (body.parentId) { set.status = 400; return { success: false, message: 'A team leader has no manager' }; }
      const digits = String(body.phone || '').replace(/\D/g, '').slice(-10);
      if (!body.userId && digits.length < 10) { set.status = 400; return { success: false, message: 'Enter the 10 digit mobile number' }; }
      const u = rows(await db.execute(body.userId
        ? sql`SELECT id FROM users WHERE id = ${body.userId} LIMIT 1`
        : sql`SELECT id FROM users WHERE right(regexp_replace(phone, '\\D', '', 'g'), 10) = ${digits} LIMIT 1`))[0];
      if (!u) { set.status = 404; return { success: false, message: 'No user with this mobile number. Ask them to sign in to Naploo once first.' }; }
      try {
        const r = rows(await db.execute(sql`INSERT INTO sales_team_members (user_id, name, role, parent_id) VALUES (${u.id}, ${body.name.trim()}, ${body.role}, ${body.parentId ?? null}) RETURNING *`));
        return { success: true, member: r[0] };
      } catch { set.status = 409; return { success: false, message: 'This user is already in the team' }; }
    }, { body: t.Object({ userId: t.Optional(t.String()), phone: t.Optional(t.String()), name: t.String(), role: t.String(), parentId: t.Optional(t.Union([t.String(), t.Null()])) }) })

    // Leaving: marks inactive. Earned hardware commission is still paid, tail stops from now on.
    .patch('/team/members/:id', async ({ params, body, set }: any) => {
      if (body.active === false) {
        await db.execute(sql`UPDATE sales_team_members SET active = false, left_at = now() WHERE id = ${params.id}`);
      } else if (body.active === true) {
        await db.execute(sql`UPDATE sales_team_members SET active = true, left_at = NULL WHERE id = ${params.id}`);
      }
      return { success: true };
    }, { body: t.Object({ active: t.Optional(t.Boolean()) }) })

    // Tag a pod set to the executive who sold it. soldAt starts the 24 month tail clock.
    .put('/pod-sets/:id/sold-by', async ({ params, body, set }: any) => {
      if (body.memberId === null) {
        await db.execute(sql`UPDATE pod_sets SET sold_by_member_id = NULL, sold_at = NULL, sold_via_distributor = false WHERE id = ${params.id}`);
        return { success: true };
      }
      const m = rows(await db.execute(sql`SELECT id FROM sales_team_members WHERE id = ${body.memberId}`))[0];
      if (!m) { set.status = 404; return { success: false, message: 'Member not found' }; }
      const soldAt = body.soldAt ? new Date(body.soldAt) : new Date();
      const r = rows(await db.execute(sql`UPDATE pod_sets SET sold_by_member_id = ${body.memberId}, sold_at = ${soldAt.toISOString()}::timestamptz, sold_via_distributor = ${!!body.viaDistributor} WHERE id = ${params.id} RETURNING id`));
      if (!r.length) { set.status = 404; return { success: false, message: 'Pod set not found' }; }
      return { success: true };
    }, { body: t.Object({ memberId: t.Union([t.String(), t.Null()]), soldAt: t.Optional(t.String()), viaDistributor: t.Optional(t.Boolean()) }) })

    // One pod sale from BIDUA's order system: profit of the model sold. ref makes it safe to retry.
    .post('/team/hardware', async ({ body, set }: any) => {
      if (!(body.profit > 0)) { set.status = 400; return { success: false, message: 'Profit must be more than zero' }; }
      try {
        const created = await addHardwareCommission(db, { memberId: body.memberId, ref: body.ref.trim(), profit: body.profit, podSetId: body.podSetId });
        return { success: true, created };
      } catch (e: any) { set.status = 404; return { success: false, message: e.message }; }
    }, { body: t.Object({ memberId: t.String(), ref: t.String(), profit: t.Number(), podSetId: t.Optional(t.String()) }) })

    .get('/team/entries', async ({ query }: any) => {
      const r = rows(await db.execute(sql`SELECT e.*, m.name AS member_name FROM team_commission_entries e JOIN sales_team_members m ON m.id = e.member_id
        WHERE (${query.memberId ?? null}::uuid IS NULL OR e.member_id = ${query.memberId ?? null}::uuid) ORDER BY e.created_at DESC LIMIT 300`));
      return { success: true, entries: r };
    })

    // Cancelled or refunded sale: take the commission back, only while it has not been paid.
    .post('/team/entries/:id/reverse', async ({ params, set }: any) => {
      const r = rows(await db.execute(sql`UPDATE team_commission_entries SET status = 'reversed' WHERE id = ${params.id} AND status = 'accrued' RETURNING id`));
      if (!r.length) { set.status = 409; return { success: false, message: 'Only an unpaid entry can be reversed' }; }
      return { success: true };
    })

    // Bank details are entered by admin from the signed member form, then marked verified after checking.
    .put('/team/members/:id/bank', async ({ params, body, set }: any) => {
      const holder = String(body.holderName || '').trim().replace(/\s+/g, ' ');
      const ifsc = String(body.ifsc || '').trim().toUpperCase();
      const acct = String(body.accountNumber || '').replace(/\s/g, '');
      if (holder.length < 3) { set.status = 400; return { success: false, message: 'Enter the account holder name' }; }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) { set.status = 400; return { success: false, message: 'IFSC must be 11 characters, for example HDFC0001234' }; }
      if (!/^\d{9,18}$/.test(acct)) { set.status = 400; return { success: false, message: 'Account number must be 9 to 18 digits' }; }
      let enc: string;
      try { enc = encryptField(acct); } catch { set.status = 503; return { success: false, message: 'Bank details cannot be saved right now' }; }
      await db.execute(sql`INSERT INTO team_bank_accounts (member_id, holder_name, bank_name, ifsc, account_enc, account_last4, verified)
        VALUES (${params.id}, ${holder}, ${String(body.bankName).trim()}, ${ifsc}, ${enc}, ${acct.slice(-4)}, false)
        ON CONFLICT (member_id) DO UPDATE SET holder_name = EXCLUDED.holder_name, bank_name = EXCLUDED.bank_name, ifsc = EXCLUDED.ifsc,
          account_enc = EXCLUDED.account_enc, account_last4 = EXCLUDED.account_last4, verified = false, verified_at = NULL, updated_at = now()`);
      return { success: true };
    }, { body: t.Object({ holderName: t.String(), bankName: t.String(), ifsc: t.String(), accountNumber: t.String() }) })

    .post('/team/members/:id/bank-verified', async ({ params, body, set }: any) => {
      const r = rows(await db.execute(sql`UPDATE team_bank_accounts SET verified = ${body.verified}, verified_at = ${body.verified ? sql`now()` : null} WHERE member_id = ${params.id} RETURNING member_id`));
      if (!r.length) { set.status = 404; return { success: false, message: 'No bank details on file' }; }
      return { success: true };
    }, { body: t.Object({ verified: t.Boolean() }) })

    // Monthly settlement. Tail counts once the stay is checked out. Hardware counts after the 30 day clawback window.
    .post('/payouts/generate-team-settlements', async ({ body }: any) => {
      const input = body || {};
      const periodEnd = input.periodEnd ? new Date(input.periodEnd) : new Date();
      const tdsPercent = input.tdsPercent ?? 0;
      const clawbackCut = new Date(Date.now() - CLAWBACK_DAYS * 24 * 60 * 60 * 1000);
      // A cancelled booking never pays tail.
      await db.execute(sql`UPDATE team_commission_entries SET status = 'reversed'
        WHERE kind = 'tail' AND status = 'accrued' AND booking_id IN (SELECT id FROM bookings WHERE status IN ('cancelled', 'no_show'))`);
      const due = rows(await db.execute(sql`
        SELECT m.id AS member_id, m.user_id, SUM(e.amount)::float AS amount, MIN(e.created_at) AS first_at
        FROM team_commission_entries e JOIN sales_team_members m ON m.id = e.member_id
        WHERE e.status = 'accrued' AND e.created_at <= ${periodEnd.toISOString()}::timestamptz
          AND ((e.kind = 'tail' AND e.booking_id IN (SELECT id FROM bookings WHERE status = 'checked_out'))
            OR (e.kind = 'hardware' AND e.created_at <= ${clawbackCut.toISOString()}::timestamptz))
        GROUP BY m.id, m.user_id`));
      const created: any[] = [];
      let skipped = 0;
      for (const d of due) {
        const amount = round2(Number(d.amount));
        if (amount <= 0) { skipped += 1; continue; }
        const tds = round2(amount * (tdsPercent / 100));
        await db.transaction(async (tx) => {
          const [payout] = await tx.insert(payouts).values({
            userId: d.user_id, payoutType: 'team', amount: String(amount), tdsDeducted: String(tds),
            netAmount: String(round2(amount - tds)), status: 'pending', periodStart: new Date(d.first_at), periodEnd,
          }).returning();
          await tx.execute(sql`UPDATE team_commission_entries SET status = 'paid', payout_id = ${payout.id}
            WHERE member_id = ${d.member_id} AND status = 'accrued' AND created_at <= ${periodEnd.toISOString()}::timestamptz
              AND ((kind = 'tail' AND booking_id IN (SELECT id FROM bookings WHERE status = 'checked_out'))
                OR (kind = 'hardware' AND created_at <= ${clawbackCut.toISOString()}::timestamptz))`);
          created.push(payout);
        });
      }
      return { success: true, created: created.length, skipped, payouts: created };
    }, { body: t.Optional(t.Object({ periodEnd: t.Optional(t.String()), tdsPercent: t.Optional(t.Number()) })) });
}
