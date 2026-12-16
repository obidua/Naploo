// Admin side of distributors: who sold which owner-funded pod set, and what they have earned.
import { t } from 'elysia';
import { db } from '@naploo/db';
import { sql } from 'drizzle-orm';
import { ensureFeeTables } from '../../_shared/fees';
import { OWNER_FUNDED } from '../../_shared/models';

ensureFeeTables(db).catch((e: any) => console.error('fee tables init failed', e?.message));

const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.rows ?? []);

export function registerAdminDistributors(app: any) {
  return app
    .get('/distributors', async () => {
      const list = rows(await db.execute(sql`
        SELECT d.*,
          (SELECT COUNT(*) FROM pod_sets s WHERE s.distributor_id = d.id)::int AS pod_sets,
          COALESCE((SELECT SUM(l.amount) FROM distributor_ledger l WHERE l.distributor_id = d.id AND l.status = 'accrued'), 0)::float AS accrued,
          COALESCE((SELECT SUM(l.amount) FROM distributor_ledger l WHERE l.distributor_id = d.id AND l.status = 'paid'), 0)::float AS paid
        FROM distributors d ORDER BY d.name`));
      return { success: true, rates: { share: OWNER_FUNDED.distributorShare, gold: OWNER_FUNDED.distributorShareGold, termYears: OWNER_FUNDED.termYears }, distributors: list };
    })

    .post('/distributors', async ({ body, set }: any) => {
      const name = String(body.name || '').trim();
      if (!name) { set.status = 400; return { success: false, message: 'Name is required' }; }
      const r = rows(await db.execute(sql`INSERT INTO distributors (name, phone, city, gstin, pan, tier)
        VALUES (${name}, ${body.phone ?? null}, ${body.city ?? null}, ${body.gstin ?? null}, ${body.pan ?? null}, ${body.tier === 'gold' ? 'gold' : 'standard'}) RETURNING *`));
      set.status = 201;
      return { success: true, distributor: r[0] };
    }, { body: t.Object({ name: t.String(), phone: t.Optional(t.String()), city: t.Optional(t.String()), gstin: t.Optional(t.String()), pan: t.Optional(t.String()), tier: t.Optional(t.String()) }) })

    .patch('/distributors/:id', async ({ params, body, set }: any) => {
      const r = rows(await db.execute(sql`UPDATE distributors SET
        tier = COALESCE(${body.tier === 'gold' || body.tier === 'standard' ? body.tier : null}, tier),
        active = COALESCE(${typeof body.active === 'boolean' ? body.active : null}, active)
        WHERE id = ${params.id} RETURNING *`));
      if (!r.length) { set.status = 404; return { success: false, message: 'Distributor not found' }; }
      return { success: true, distributor: r[0] };
    }, { body: t.Object({ tier: t.Optional(t.String()), active: t.Optional(t.Boolean()) }) })

    // Tie a pod set to the distributor who sold it, and set its install date (the 5-year clock starts there).
    .put('/pod-sets/:id/distributor', async ({ params, body, set }: any) => {
      const installed = body.installedAt ? new Date(body.installedAt) : null;
      if (installed && isNaN(installed.getTime())) { set.status = 400; return { success: false, message: 'Invalid install date' }; }
      if (body.distributorId) {
        const d = rows(await db.execute(sql`SELECT id FROM distributors WHERE id = ${body.distributorId} LIMIT 1`));
        if (!d.length) { set.status = 404; return { success: false, message: 'Distributor not found' }; }
      }
      const r = rows(await db.execute(sql`UPDATE pod_sets SET
          distributor_id = ${body.distributorId ?? null},
          sold_via_distributor = ${!!body.distributorId},
          installed_at = COALESCE(${installed ? installed.toISOString() : null}::timestamptz, installed_at)
        WHERE id = ${params.id} RETURNING id`));
      if (!r.length) { set.status = 404; return { success: false, message: 'Pod set not found' }; }
      return { success: true };
    }, { body: t.Object({ distributorId: t.Union([t.String(), t.Null()]), installedAt: t.Optional(t.String()) }) })

    .get('/distributor-ledger', async () => {
      const list = rows(await db.execute(sql`
        SELECT l.id, l.amount::float AS amount, l.fee_amount::float AS fee_amount, l.share_percent::float AS share_percent, l.status, l.created_at,
               d.name AS distributor, s.set_number, b.booking_number, b.source
        FROM distributor_ledger l JOIN distributors d ON d.id = l.distributor_id
        LEFT JOIN pod_sets s ON s.id = l.pod_set_id LEFT JOIN bookings b ON b.id = l.booking_id
        ORDER BY l.created_at DESC LIMIT 300`));
      return { success: true, entries: list };
    });
}
