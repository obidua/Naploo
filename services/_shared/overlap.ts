// The database refuses two active bookings for the same pod or room over the same time
// (exclusion constraints created by booking-service at startup). This turns that refusal into a 409.
export function isOverlapViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string; constraint_name?: string }; constraint_name?: string; message?: string } | null;
  if (!err) return false;
  return err.code === '23P01' || err.cause?.code === '23P01'
    || /bookings_no_overlap/.test(String(err.constraint_name || err.cause?.constraint_name || err.message || ''));
}

export const OVERLAP_MESSAGE = 'That slot was just booked by someone else. Please pick another time.';
