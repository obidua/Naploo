// Owner-funded pods: booking source stamp and distributor share ledger.
// Fee rules live in models.ts (feeForBooking). A distributor earns a share of Naploo's fee on the pods they sold,
// for the same 5-year term as the fee. Pod owner (lease) and legacy pod sets are not touched.
import { sql } from 'drizzle-orm';
import { OWNER_FUNDED, termEnd } from './models';

const round2 = (n: number) => Math.round(n * 100) / 100;
const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);

export async function ensureFeeTables(db: any) {
  await db.execute(sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS source varchar(20)`);
  await db.execute(sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS platform_fee_percent numeric(5,2)`);
  await db.execute(sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS fee_model varchar(20)`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS distributors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(160) NOT NULL,
    phone varchar(20),
    city varchar(80),
    gstin varchar(20),
    pan varchar(12),
    tier varchar(10) NOT NULL DEFAULT 'standard',
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS distributor_id uuid`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS distributor_ledger (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    distributor_id uuid NOT NULL,
    pod_set_id uuid,
    booking_id uuid NOT NULL UNIQUE,
    fee_amount numeric(12,2) NOT NULL,
    share_percent numeric(5,2) NOT NULL,
    amount numeric(12,2) NOT NULL,
    status varchar(12) NOT NULL DEFAULT 'accrued',
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
}

/** Save where the booking came from and which fee rule priced it. Never throws. */
export async function stampBookingFee(db: any, bookingId: string, source: string, feePercent: number, feeModel: string) {
  try {
    await db.execute(sql`UPDATE bookings SET source = ${source}, platform_fee_percent = ${feePercent}, fee_model = ${feeModel} WHERE id = ${bookingId}`);
  } catch (e: any) {
    console.error('stamp booking fee failed', e?.message);
  }
}

/** Distributor share on a booking that was priced on the platform-fee rule. Safe to call more than once. */
export async function accrueDistributorShare(db: any, bookingId: string): Promise<number> {
  const b = rows(await db.execute(sql`
    SELECT b.id, b.booking_type, b.naploo_share, b.check_in, b.fee_model, ps.id AS pod_set_id, ps.installed_at, ps.created_at,
           d.id AS distributor_id, d.tier, d.active
    FROM bookings b JOIN pods p ON p.id = b.pod_id JOIN pod_sets ps ON ps.id = p.pod_set_id
    JOIN distributors d ON d.id = ps.distributor_id
    WHERE b.id = ${bookingId} LIMIT 1`))[0];
  if (!b || b.booking_type !== 'pod' || b.fee_model !== 'platform_fee' || !b.active) return 0;
  if (new Date(b.check_in).getTime() >= termEnd(b.installed_at, b.created_at).getTime()) return 0;
  const fee = Number(b.naploo_share);
  if (!(fee > 0)) return 0;
  const pct = b.tier === 'gold' ? OWNER_FUNDED.distributorShareGold : OWNER_FUNDED.distributorShare;
  const amount = round2((fee * pct) / 100);
  if (amount <= 0) return 0;
  const r = await db.execute(sql`INSERT INTO distributor_ledger (distributor_id, pod_set_id, booking_id, fee_amount, share_percent, amount)
    VALUES (${b.distributor_id}, ${b.pod_set_id}, ${bookingId}, ${fee}, ${pct}, ${amount}) ON CONFLICT (booking_id) DO NOTHING RETURNING id`);
  return rows(r).length;
}

/** A cancelled or refunded booking cancels its unpaid distributor share. */
export async function reverseDistributorShare(db: any, bookingId: string) {
  await db.execute(sql`UPDATE distributor_ledger SET status = 'reversed' WHERE booking_id = ${bookingId} AND status = 'accrued'`);
}
