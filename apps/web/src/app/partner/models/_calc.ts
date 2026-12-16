// Public fee numbers for the partner pages. Keep in sync with services/_shared/models.ts (OWNER_FUNDED, MODELS).
export const FEES = {
  naplooSourced: 15,      // Marketplace model, first 5 years, bookings from Naploo website, app or OTA channel
  direct: 10,             // Marketplace model, first 5 years, walk-in, phone and the hotel's own bookings
  naplooSourcedAfter: 18, // after the 5-year term
  directAfter: 0,
  distributor: 20,        // percent of Naploo's fee
  distributorGold: 25,
  termYears: 5,
};

export const rupee = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const rupee2 = (n: number) => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export interface FeeInput { pods: number; hoursPerDay: number; rate: number; sourcedPct: number }

/** One month (30 days) of Marketplace fees, before GST, for either phase of the 5-year term. */
export function marketplaceMonth({ pods, hoursPerDay, rate, sourcedPct }: FeeInput, afterTerm: boolean) {
  const value = pods * hoursPerDay * rate * 30;
  const sourced = value * (sourcedPct / 100);
  const direct = value - sourced;
  const webPct = afterTerm ? FEES.naplooSourcedAfter : FEES.naplooSourced;
  const directPct = afterTerm ? FEES.directAfter : FEES.direct;
  const feeWeb = (sourced * webPct) / 100;
  const feeDirect = (direct * directPct) / 100;
  const fee = feeWeb + feeDirect;
  return { value, sourced, direct, webPct, directPct, feeWeb, feeDirect, fee, keep: value - fee, effective: value > 0 ? (fee / value) * 100 : 0 };
}
