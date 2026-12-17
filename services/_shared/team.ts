// Sales team commission ledger. Rates and rules: docs/sales-team-commission.md
//   hardware: share of the profit on a pod sale (executive 20, coordinator 5, leader 3)
//   tail:     share of Naploo's fee on bookings of the pods they sold, 24 months from the sale (10, 4, 2)
import { sql } from 'drizzle-orm';

export const ROLES = ['executive', 'coordinator', 'leader'] as const;
export type TeamRole = (typeof ROLES)[number];
export const HARDWARE_PCT = [20, 5, 3]; // seller, their parent, their parent's parent
export const TAIL_PCT = [10, 4, 2];
export const TAIL_MONTHS = 24;
export const CLAWBACK_DAYS = 30;

const round2 = (n: number) => Math.round(n * 100) / 100;
const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);

export async function ensureTeamTables(db: any) {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS sales_team_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL UNIQUE,
    name varchar(120) NOT NULL,
    role varchar(20) NOT NULL,
    parent_id uuid,
    active boolean NOT NULL DEFAULT true,
    joined_at timestamptz NOT NULL DEFAULT now(),
    left_at timestamptz
  )`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS team_commission_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id uuid NOT NULL,
    kind varchar(12) NOT NULL,
    booking_id uuid,
    pod_set_id uuid,
    ref varchar(80),
    base_amount numeric(12,2) NOT NULL,
    percent numeric(5,2) NOT NULL,
    amount numeric(12,2) NOT NULL,
    status varchar(12) NOT NULL DEFAULT 'accrued',
    payout_id uuid,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_team_tail_booking ON team_commission_entries (member_id, booking_id) WHERE kind = 'tail'`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_team_hardware_ref ON team_commission_entries (member_id, ref) WHERE kind = 'hardware'`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS team_bank_accounts (
    member_id uuid PRIMARY KEY,
    holder_name varchar(120) NOT NULL,
    bank_name varchar(100) NOT NULL,
    ifsc varchar(11) NOT NULL,
    account_enc text NOT NULL,
    account_last4 varchar(4) NOT NULL,
    verified boolean NOT NULL DEFAULT false,
    verified_at timestamptz,
    updated_at timestamptz DEFAULT now()
  )`);
  await db.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS sold_by_member_id uuid`);
  await db.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS sold_at timestamptz`);
  await db.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS sold_via_distributor boolean NOT NULL DEFAULT false`);
}

/** The seller and up to two managers above them, seller first. Only the seller's own line, never across teams. */
export async function chainOf(db: any, memberId: string): Promise<{ id: string; active: boolean }[]> {
  const out: { id: string; active: boolean }[] = [];
  let cur: string | null = memberId;
  for (let i = 0; i < 3 && cur; i++) {
    const m = rows(await db.execute(sql`SELECT id, parent_id, active FROM sales_team_members WHERE id = ${cur} LIMIT 1`))[0];
    if (!m) break;
    out.push({ id: m.id, active: !!m.active });
    cur = m.parent_id;
  }
  return out;
}

/** Called when a booking is paid. Adds one tail entry per member in the seller's line. Safe to call more than once. */
export async function accrueTeamTail(db: any, bookingId: string): Promise<number> {
  const b = rows(await db.execute(sql`
    SELECT b.id, b.booking_type, b.naploo_share, ps.id AS pod_set_id, ps.sold_by_member_id, ps.sold_at, ps.sold_via_distributor
    FROM bookings b JOIN pods p ON p.id = b.pod_id JOIN pod_sets ps ON ps.id = p.pod_set_id
    WHERE b.id = ${bookingId} LIMIT 1`))[0];
  if (!b || b.booking_type !== 'pod' || !b.sold_by_member_id || b.sold_via_distributor || !b.sold_at) return 0;
  const until = new Date(b.sold_at); until.setMonth(until.getMonth() + TAIL_MONTHS);
  if (Date.now() > until.getTime()) return 0;
  const fee = Number(b.naploo_share);
  if (!(fee > 0)) return 0;
  const chain = await chainOf(db, b.sold_by_member_id);
  let n = 0;
  for (let i = 0; i < chain.length; i++) {
    if (!chain[i].active) continue; // a member who left earns no tail, it stays with Naploo
    const amount = round2((fee * TAIL_PCT[i]) / 100);
    if (amount <= 0) continue;
    await db.execute(sql`INSERT INTO team_commission_entries (member_id, kind, booking_id, pod_set_id, base_amount, percent, amount)
      VALUES (${chain[i].id}, 'tail', ${bookingId}, ${b.pod_set_id}, ${fee}, ${TAIL_PCT[i]}, ${amount}) ON CONFLICT DO NOTHING`);
    n++;
  }
  return n;
}

/** One pod sale: hardware commission for the seller's line, on the profit of the model sold. */
export async function addHardwareCommission(db: any, input: { memberId: string; ref: string; profit: number; podSetId?: string | null }) {
  const chain = await chainOf(db, input.memberId);
  if (!chain.length) throw new Error('Member not found');
  const created: { memberId: string; amount: number }[] = [];
  for (let i = 0; i < chain.length; i++) {
    if (!chain[i].active) continue;
    const amount = round2((input.profit * HARDWARE_PCT[i]) / 100);
    if (amount <= 0) continue;
    const r = await db.execute(sql`INSERT INTO team_commission_entries (member_id, kind, pod_set_id, ref, base_amount, percent, amount)
      VALUES (${chain[i].id}, 'hardware', ${input.podSetId ?? null}, ${input.ref}, ${input.profit}, ${HARDWARE_PCT[i]}, ${amount}) ON CONFLICT DO NOTHING RETURNING id`);
    if (rows(r).length) created.push({ memberId: chain[i].id, amount });
  }
  return created;
}
