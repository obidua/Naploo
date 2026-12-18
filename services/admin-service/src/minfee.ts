// Minimum monthly fee for models where Naploo pays the running cost (FOCO and pod owner lease).
// Each month Naploo is due the higher of its percentage fee on bookings and a minimum per pod (Rs.15,000 by default).
// The calendar month of install is free. A shortfall is recorded here, then taken out of the hotel / pod owner
// payout in the next settlement run. It never takes a payout below zero; what is left stays open and carries over.
import { t } from 'elysia';
import { db } from '@naploo/db';
import { sql } from 'drizzle-orm';

export const MIN_FEE_PER_POD = 15000;
export const MIN_FEE_MODELS = ['foco', 'lease'];

const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);
const round2 = (n: number) => Math.round(n * 100) / 100;

export async function ensureMinFeeTables(d: any) {
  await d.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS min_fee_per_pod numeric(10,2)`);
  await d.execute(sql`CREATE TABLE IF NOT EXISTS min_fee_adjustments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pod_set_id uuid NOT NULL,
    month varchar(7) NOT NULL,
    pods integer NOT NULL,
    per_pod numeric(10,2) NOT NULL,
    minimum numeric(12,2) NOT NULL,
    fee_taken numeric(12,2) NOT NULL,
    shortfall numeric(12,2) NOT NULL,
    applied numeric(12,2) NOT NULL DEFAULT 0,
    status varchar(12) NOT NULL DEFAULT 'open',
    last_payout_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (pod_set_id, month)
  )`);
}
ensureMinFeeTables(db).catch((e: any) => console.error('min fee tables init failed', e?.message));

/** How much of `available` (a payout before deduction) goes to open shortfalls for this payee. Does not write. */
export async function planShortfall(tx: any, kind: 'partner' | 'investor', userId: string, available: number) {
  const open = kind === 'partner'
    ? rows(await tx.execute(sql`SELECT a.id, (a.shortfall - a.applied)::float AS remaining
        FROM min_fee_adjustments a JOIN pod_sets s ON s.id = a.pod_set_id JOIN partners p ON p.id = s.partner_id
        WHERE s.ownership::text = 'partner' AND COALESCE(s.owner_id, p.user_id) = ${userId} AND a.shortfall > a.applied
        ORDER BY a.month, a.created_at FOR UPDATE OF a`))
    : rows(await tx.execute(sql`SELECT a.id, (a.shortfall - a.applied)::float AS remaining
        FROM min_fee_adjustments a JOIN pod_sets s ON s.id = a.pod_set_id
        WHERE s.ownership::text = 'investor' AND a.shortfall > a.applied
          AND EXISTS (SELECT 1 FROM investments i JOIN investors inv ON inv.id = i.investor_id WHERE i.pod_set_id = s.id AND inv.user_id = ${userId})
        ORDER BY a.month, a.created_at FOR UPDATE OF a`));
  let left = Math.max(0, available);
  const allocations: { id: string; amount: number }[] = [];
  for (const r of open) {
    if (left <= 0) break;
    const take = round2(Math.min(left, Number(r.remaining)));
    if (take <= 0) continue;
    allocations.push({ id: r.id, amount: take });
    left = round2(left - take);
  }
  const deducted = round2(allocations.reduce((s, a) => s + a.amount, 0));
  return { deducted, allocations };
}

export async function commitShortfall(tx: any, allocations: { id: string; amount: number }[], payoutId: string) {
  for (const a of allocations) {
    await tx.execute(sql`UPDATE min_fee_adjustments SET
      applied = applied + ${a.amount}::numeric,
      status = CASE WHEN applied + ${a.amount}::numeric >= shortfall THEN 'applied' ELSE 'open' END,
      last_payout_id = ${payoutId}
      WHERE id = ${a.id}`);
  }
}

/** Work out the minimum for one finished month and save it. Safe to run again: rows already taken from a payout are left alone. */
export async function computeMonth(month: string, d: any = db) {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new Error('Month must look like 2026-12');
  const y = Number(m[1]); const mo = Number(m[2]);
  if (mo < 1 || mo > 12) throw new Error('Month must look like 2026-12');
  const start = new Date(Date.UTC(y, mo - 1, 1));
  const end = new Date(Date.UTC(y, mo, 1));
  if (end.getTime() > Date.now()) throw new Error('That month is not over yet');
  const sets = rows(await d.execute(sql`
    SELECT s.id, s.operating_model, COALESCE(s.min_fee_per_pod, ${MIN_FEE_PER_POD}::numeric)::float AS per_pod,
      COALESCE(s.installed_at, s.created_at) AS since,
      (SELECT COUNT(*) FROM pods p WHERE p.pod_set_id = s.id)::int AS pods,
      COALESCE((SELECT SUM(b.naploo_share) FROM bookings b JOIN pods p ON p.id = b.pod_id
        WHERE p.pod_set_id = s.id AND b.status = 'checked_out'
          AND b.check_out >= ${start.toISOString()}::timestamptz AND b.check_out < ${end.toISOString()}::timestamptz), 0)::float AS fee_taken
    FROM pod_sets s WHERE s.operating_model IN ('foco', 'lease') AND s.is_active = true`));
  const out: any[] = [];
  for (const s of sets) {
    const since = new Date(s.since);
    const installMonth = Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), 1);
    if (start.getTime() <= installMonth) continue; // install month is free
    const pods = Number(s.pods);
    if (pods <= 0) continue;
    const perPod = Number(s.per_pod);
    const minimum = round2(pods * perPod);
    const feeTaken = round2(Number(s.fee_taken));
    const shortfall = round2(Math.max(0, minimum - feeTaken));
    const status = shortfall > 0 ? 'open' : 'met';
    const r = rows(await d.execute(sql`
      INSERT INTO min_fee_adjustments (pod_set_id, month, pods, per_pod, minimum, fee_taken, shortfall, status)
      VALUES (${s.id}, ${month}, ${pods}, ${perPod}::numeric, ${minimum}::numeric, ${feeTaken}::numeric, ${shortfall}::numeric, ${status})
      ON CONFLICT (pod_set_id, month) DO UPDATE SET pods = EXCLUDED.pods, per_pod = EXCLUDED.per_pod, minimum = EXCLUDED.minimum,
        fee_taken = EXCLUDED.fee_taken, shortfall = EXCLUDED.shortfall, status = EXCLUDED.status
        WHERE min_fee_adjustments.applied = 0
      RETURNING *`));
    if (r[0]) out.push(r[0]);
  }
  return out;
}

export function registerAdminMinFee(app: any) {
  return app
    .get('/min-fee', async () => {
      const list = rows(await db.execute(sql`
        SELECT a.*, s.set_number, s.operating_model, s.ownership::text AS ownership, p.business_name,
          (a.shortfall - a.applied)::float AS remaining
        FROM min_fee_adjustments a JOIN pod_sets s ON s.id = a.pod_set_id LEFT JOIN partners p ON p.id = s.partner_id
        ORDER BY a.month DESC, p.business_name, s.set_number LIMIT 300`));
      return { success: true, config: { perPod: MIN_FEE_PER_POD, models: MIN_FEE_MODELS }, adjustments: list };
    })

    .post('/min-fee/run', async ({ body, set }: any) => {
      try {
        const done = await computeMonth(String(body.month || ''));
        return { success: true, month: body.month, count: done.length, shortfallTotal: round2(done.reduce((a, r) => a + Number(r.shortfall), 0)), adjustments: done };
      } catch (e: any) {
        set.status = 400;
        return { success: false, message: e?.message || 'Could not run' };
      }
    }, { body: t.Object({ month: t.String() }) })

    .put('/pod-sets/:id/min-fee', async ({ params, body, set }: any) => {
      if (body.perPod != null && (!(body.perPod >= 0) || body.perPod > 100000)) { set.status = 400; return { success: false, message: 'Amount per pod must be between 0 and 1,00,000' }; }
      const r = rows(await db.execute(sql`UPDATE pod_sets SET min_fee_per_pod = ${body.perPod ?? null} WHERE id = ${params.id} RETURNING id, min_fee_per_pod`));
      if (!r.length) { set.status = 404; return { success: false, message: 'Pod set not found' }; }
      return { success: true, podSet: r[0] };
    }, { body: t.Object({ perPod: t.Union([t.Number(), t.Null()]) }) });
}
