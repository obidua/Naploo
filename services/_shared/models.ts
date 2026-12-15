// Operating models for pods. One table decides who earns what on a pod booking.
//
// share = the part of the booking (before GST) that goes to the pod owner / operator, the rest is Naploo's fee.
// A pod set with no model saved keeps the legacy split (60% owner / 40% Naploo), so nothing changes until
// admin assigns a model to a pod set.
import { sql } from 'drizzle-orm';

export type ModelKey = 'marketplace' | 'foco' | 'lease' | 'cofo' | 'coco';

export interface OperatingModel {
  key: ModelKey;
  label: string;
  pods: string;      // who owns the pods
  runs: string;      // who runs the property day to day
  defaultFee: number; // Naploo's cut, percent of the pre-GST booking amount
  minFee: number;
  maxFee: number;
  payee: 'hotel' | 'investor' | 'none'; // who the owner share is paid to
}

export const MODELS: Record<ModelKey, OperatingModel> = {
  marketplace: { key: 'marketplace', label: 'Marketplace (FOFO)', pods: 'Hotel', runs: 'Hotel', defaultFee: 15, minFee: 10, maxFee: 20, payee: 'hotel' },
  foco:        { key: 'foco',        label: 'Naploo managed (FOCO)', pods: 'Hotel or pod owner', runs: 'Naploo', defaultFee: 40, minFee: 30, maxFee: 45, payee: 'hotel' },
  lease:       { key: 'lease',       label: 'Pod owner lease', pods: 'Pod owner', runs: 'Naploo', defaultFee: 40, minFee: 40, maxFee: 65, payee: 'investor' },
  cofo:        { key: 'cofo',        label: 'Naploo pods, hotel runs (COFO)', pods: 'Naploo', runs: 'Hotel', defaultFee: 60, minFee: 50, maxFee: 65, payee: 'hotel' },
  coco:        { key: 'coco',        label: 'Naploo owned and run (COCO)', pods: 'Naploo', runs: 'Naploo', defaultFee: 90, minFee: 85, maxFee: 95, payee: 'hotel' },
};

export const LEGACY_FEE = 40;

export function isModelKey(k: unknown): k is ModelKey {
  return typeof k === 'string' && k in MODELS;
}

/** Naploo fee percent for a model, clamped to that model's allowed range. */
export function feeFor(model: string | null | undefined, override?: number | string | null): number {
  if (!isModelKey(model)) return LEGACY_FEE;
  const m = MODELS[model];
  const o = override == null || override === '' ? NaN : Number(override);
  if (!Number.isFinite(o)) return m.defaultFee;
  return Math.min(m.maxFee, Math.max(m.minFee, o));
}

/** Add the columns once. Safe to call from every service on start. */
export async function ensureModelColumns(db: any) {
  await db.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS operating_model varchar(20)`);
  await db.execute(sql`ALTER TABLE pod_sets ADD COLUMN IF NOT EXISTS platform_fee_percent numeric(5,2)`);
}

/** Owner share (0..1) for a pod set, read from its saved model. */
export async function ownerShareRateForPodSet(db: any, podSetId: string | null | undefined): Promise<number> {
  if (!podSetId) return 1 - LEGACY_FEE / 100;
  try {
    const r: any = await db.execute(sql`SELECT operating_model, platform_fee_percent FROM pod_sets WHERE id = ${podSetId} LIMIT 1`);
    const row = (Array.isArray(r) ? r : r.rows || [])[0];
    return 1 - feeFor(row?.operating_model, row?.platform_fee_percent) / 100;
  } catch {
    return 1 - LEGACY_FEE / 100; // column not there yet: legacy split
  }
}
