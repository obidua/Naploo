/**
 * Multi-hour pod pricing. A longer stay costs less per hour:
 * hours -> multiple of the 1-hour rate. Hours not listed are charged linearly.
 *
 * KEEP IN SYNC with computeQuote() in services/booking-service/src/index.ts,
 * which is the authoritative price that is actually charged, and with
 * apps/mobile/src/utils/podPricing.ts.
 */
export const POD_HOUR_MULTIPLIERS: Record<number, number> = {
  1: 1,
  2: 1.8,
  3: 2.5,
  4: 3.2,
  6: 4.5,
  8: 5.5,
  12: 7,
};

export function podHourMultiplier(hours: number): number {
  return POD_HOUR_MULTIPLIERS[hours] ?? hours;
}

/** Subtotal (before GST) for `hours` of a pod whose 1-hour rate is `hourlyRate`. */
export function podSubtotal(hourlyRate: number, hours: number): number {
  return Math.round(hourlyRate * podHourMultiplier(hours));
}
