// Pod unlock code. Derived from the booking with an HMAC, so nothing is stored and every service
// computes the same value. Valid from 30 minutes before the slot until the booking's check-out.
import { createHmac, timingSafeEqual } from 'crypto';

const OPENS_BEFORE_MS = 30 * 60 * 1000;

function secret(): string {
  const s = process.env.UNLOCK_SECRET || process.env.JWT_SECRET;
  if (!s) throw new Error('UNLOCK_SECRET or JWT_SECRET must be set');
  return s;
}

type B = { id: string; status: string; checkIn: Date | string; checkOut: Date | string; bookingType?: string };

export function unlockCodeFor(b: Pick<B, 'id' | 'checkIn'>): string {
  const h = createHmac('sha256', secret()).update(`unlock:${b.id}:${new Date(b.checkIn).toISOString()}`).digest();
  return String(h.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

export function unlockWindow(b: B, now = Date.now()) {
  const opensAt = new Date(new Date(b.checkIn).getTime() - OPENS_BEFORE_MS);
  const closesAt = new Date(b.checkOut);
  const eligible = b.bookingType === 'pod' && ['confirmed', 'checked_in'].includes(b.status);
  return { opensAt, closesAt, eligible, open: eligible && now >= opensAt.getTime() && now <= closesAt.getTime() };
}

/** Fields for the booking owner: the code only while the window is open. */
export function unlockFieldsForOwner(b: B) {
  const w = unlockWindow(b);
  if (!w.eligible) return {};
  return { unlockOpensAt: w.opensAt.toISOString(), ...(w.open ? { unlockCode: unlockCodeFor(b) } : {}) };
}

export function checkUnlockCode(b: B, code: string): { ok: boolean; reason?: string } {
  const w = unlockWindow(b);
  if (!w.eligible) return { ok: false, reason: 'This booking is not eligible for an unlock code' };
  if (!w.open) return { ok: false, reason: w.opensAt.getTime() > Date.now() ? 'The unlock code is not active yet' : 'The unlock code has expired' };
  const a = Buffer.from(unlockCodeFor(b));
  const c = Buffer.from(String(code).trim().padEnd(6, ' ').slice(0, 6));
  return a.length === c.length && timingSafeEqual(a, c) ? { ok: true } : { ok: false, reason: 'Wrong code' };
}
