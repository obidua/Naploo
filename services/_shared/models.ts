// Operating models for pods. One table decides who earns what on a pod booking.
//
// share = the part of the booking (before GST) that goes to the pod owner / operator, the rest is Naploo's fee.
// A pod set with no model saved keeps the legacy split (60% owner / 40% Naploo), so nothing changes until
// admin assigns a model to a pod set.
import { sql } from 'drizzle-orm';

export type ModelKey = 'marketplace' | 'listing' | 'foco' | 'lease' | 'cofo' | 'coco';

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
  listing:     { key: 'listing',     label: 'Listing partner (existing pods)', pods: 'Hotel (bought elsewhere)', runs: 'Hotel', defaultFee: 18, minFee: 15, maxFee: 20, payee: 'hotel' },
  foco:        { key: 'foco',        label: 'Naploo managed (FOCO)', pods: 'Hotel or pod owner', runs: 'Naploo', defaultFee: 50, minFee: 30, maxFee: 50, payee: 'hotel' },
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

// ─── Owner-funded pods (marketplace model): fee depends on where the booking came from, for 5 years ───
//   Naploo-sourced booking (website, app, OTA channel): the model's fee (default 15%) for the first 5 years, 18% after.
//   Walk-in, phone or hotel's own booking: 10% for the first 5 years, 0% after.
//   Listing partner (hotel with its own pods): the model's fee (default 18%) on Naploo-sourced bookings, 0% on direct ones, no term.
// Every other model, and pod sets with no model, ignore the booking source and keep their fixed fee.
export const NAPLOO_SOURCES = ['naploo_web', 'naploo_app', 'ota'] as const;
export const DIRECT_SOURCES = ['walk_in', 'phone_direct', 'hotel_website', 'partner_portal'] as const;
export type BookingSource = (typeof NAPLOO_SOURCES)[number] | (typeof DIRECT_SOURCES)[number];

export const OWNER_FUNDED = {
  termYears: 5,
  directFee: 10,
  directFeeAfterTerm: 0,
  platformFeeAfterTerm: 18,
  distributorShare: 20,     // percent of Naploo's fee, for the same term
  distributorShareGold: 25,
};

export function isNaplooSource(s: unknown): boolean {
  return (NAPLOO_SOURCES as readonly string[]).includes(String(s));
}

/** Accept only known sources; anything else falls back. */
export function normalizeSource(s: unknown, allowed: readonly string[], fallback: BookingSource): BookingSource {
  return typeof s === 'string' && allowed.includes(s) ? (s as BookingSource) : fallback;
}

/** When the 5-year fee term ends for a pod set: install date (else created date) plus the term. */
export function termEnd(installedAt: unknown, createdAt?: unknown): Date {
  const start = new Date((installedAt || createdAt || Date.now()) as any);
  const end = new Date(start.getTime());
  end.setFullYear(end.getFullYear() + OWNER_FUNDED.termYears);
  return end;
}

export interface PodSetFeeRow {
  operating_model?: string | null;
  platform_fee_percent?: number | string | null;
  installed_at?: unknown;
  created_at?: unknown;
}

/** Naploo's fee percent for one booking. `when` is the check-in time. */
export function feeForBooking(row: PodSetFeeRow | null | undefined, source: string, when: Date = new Date()):
  { fee: number; feeModel: 'split' | 'platform_fee'; inTerm: boolean } {
  const model = row?.operating_model;
  // Listing partner: hotel already has its own pods. Naploo charges only on bookings it brings. No term, no distributor.
  if (model === 'listing') {
    return { fee: isNaplooSource(source) ? feeFor('listing', row?.platform_fee_percent) : 0, feeModel: 'platform_fee', inTerm: true };
  }
  if (model !== 'marketplace') {
    return { fee: feeFor(model, row?.platform_fee_percent), feeModel: 'split', inTerm: true };
  }
  const inTerm = when.getTime() < termEnd(row?.installed_at, row?.created_at).getTime();
  const naploo = isNaplooSource(source);
  let fee: number;
  if (naploo) fee = inTerm ? feeFor('marketplace', row?.platform_fee_percent) : OWNER_FUNDED.platformFeeAfterTerm;
  else fee = inTerm ? OWNER_FUNDED.directFee : OWNER_FUNDED.directFeeAfterTerm;
  return { fee, feeModel: 'platform_fee', inTerm };
}

/** Fee and owner share (0..1) for a booking on a pod set. */
export async function ownerFeeFor(db: any, podSetId: string | null | undefined, source: string = 'naploo_web', when: Date = new Date()):
  Promise<{ ownerRate: number; fee: number; feeModel: 'split' | 'platform_fee'; inTerm: boolean }> {
  const legacy = { ownerRate: 1 - LEGACY_FEE / 100, fee: LEGACY_FEE, feeModel: 'split' as const, inTerm: true };
  if (!podSetId) return legacy;
  try {
    const r: any = await db.execute(sql`SELECT operating_model, platform_fee_percent, installed_at, created_at FROM pod_sets WHERE id = ${podSetId} LIMIT 1`);
    const row = (Array.isArray(r) ? r : r.rows || [])[0];
    const f = feeForBooking(row, source, when);
    return { ownerRate: 1 - f.fee / 100, ...f };
  } catch {
    return legacy; // column not there yet: legacy split
  }
}

/** Owner share (0..1) for a pod set, read from its saved model. Booking source is assumed to be Naploo's own site. */
export async function ownerShareRateForPodSet(db: any, podSetId: string | null | undefined): Promise<number> {
  return (await ownerFeeFor(db, podSetId)).ownerRate;
}
