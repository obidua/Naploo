// Sales team member's own view: earnings, their team, the pods they sold and payouts.
// Read only. Members, bank details and settlements are managed by admin (see admin-service/src/team.ts).
import { db } from '@naploo/db';
import { sql } from 'drizzle-orm';
import { ensureTeamTables, HARDWARE_PCT, TAIL_PCT, TAIL_MONTHS } from '../../_shared/team';

ensureTeamTables(db).catch((e: any) => console.error('team tables init failed', e?.message));

const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);

export function registerTeamPortal(app: any) {
  return app
    .get('/team/me', async ({ headers, set }: any) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const me = rows(await db.execute(sql`SELECT m.*, (SELECT name FROM sales_team_members p WHERE p.id = m.parent_id) AS parent_name
        FROM sales_team_members m WHERE m.user_id = ${userId} LIMIT 1`))[0];
      if (!me) return { success: true, member: null };

      const sums = rows(await db.execute(sql`SELECT
          COALESCE(SUM(amount) FILTER (WHERE status = 'accrued'), 0)::float AS accrued,
          COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)::float AS paid,
          COALESCE(SUM(amount) FILTER (WHERE status <> 'reversed' AND kind = 'hardware'), 0)::float AS hardware,
          COALESCE(SUM(amount) FILTER (WHERE status <> 'reversed' AND kind = 'tail'), 0)::float AS tail
        FROM team_commission_entries WHERE member_id = ${me.id}`))[0];

      const entries = rows(await db.execute(sql`SELECT id, kind, ref, base_amount, percent, amount, status, created_at
        FROM team_commission_entries WHERE member_id = ${me.id} ORDER BY created_at DESC LIMIT 100`));

      // Everyone under this member, with what they have earned for the company.
      const downline = rows(await db.execute(sql`
        WITH RECURSIVE t AS (
          SELECT id, name, role, parent_id, active FROM sales_team_members WHERE parent_id = ${me.id}
          UNION ALL
          SELECT m.id, m.name, m.role, m.parent_id, m.active FROM sales_team_members m JOIN t ON m.parent_id = t.id
        )
        SELECT t.id, t.name, t.role, t.parent_id, t.active,
          (SELECT COUNT(*)::int FROM pod_sets ps WHERE ps.sold_by_member_id = t.id) AS pod_sets_sold
        FROM t ORDER BY t.role DESC, t.name`));

      // Pod sets sold by this member and by their team, with how many bookings they have had.
      const podSets = rows(await db.execute(sql`
        WITH RECURSIVE t AS (
          SELECT id FROM sales_team_members WHERE id = ${me.id}
          UNION ALL
          SELECT m.id FROM sales_team_members m JOIN t ON m.parent_id = t.id
        )
        SELECT ps.id, ps.set_number, ps.sold_at, ps.sold_via_distributor, m.name AS sold_by,
          (SELECT COUNT(*)::int FROM bookings b JOIN pods p ON p.id = b.pod_id WHERE p.pod_set_id = ps.id AND b.status IN ('confirmed','checked_in','checked_out')) AS bookings
        FROM pod_sets ps JOIN sales_team_members m ON m.id = ps.sold_by_member_id
        WHERE ps.sold_by_member_id IN (SELECT id FROM t) ORDER BY ps.sold_at DESC NULLS LAST LIMIT 200`));

      const bank = rows(await db.execute(sql`SELECT holder_name, bank_name, ifsc, account_last4, verified FROM team_bank_accounts WHERE member_id = ${me.id}`))[0];
      const payoutList = rows(await db.execute(sql`SELECT id, amount, tds_deducted, net_amount, status, transfer_id, processed_at, failure_reason, period_end, created_at
        FROM payouts WHERE user_id = ${userId} AND payout_type = 'team' ORDER BY created_at DESC LIMIT 100`));

      const roleIndex = me.role === 'executive' ? 0 : me.role === 'coordinator' ? 1 : 2;
      return {
        success: true,
        member: { id: me.id, name: me.name, role: me.role, active: me.active, joinedAt: me.joined_at, leftAt: me.left_at, parentName: me.parent_name },
        rates: { hardware: HARDWARE_PCT[roleIndex === 2 ? 2 : roleIndex], tail: TAIL_PCT[roleIndex], tailMonths: TAIL_MONTHS },
        totals: sums,
        entries, downline, podSets,
        bank: bank ? { holderName: bank.holder_name, bankName: bank.bank_name, ifsc: bank.ifsc, accountMasked: 'XXXXXX' + bank.account_last4, verified: bank.verified } : null,
        payouts: payoutList,
      };
    });
}
