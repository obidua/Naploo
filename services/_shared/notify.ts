// Shared helper: tell the notification-service about a booking event.
// Fire and forget: a failed notification must never fail the booking action.
import { db } from '@naploo/db';
import { bookings, users, rooms, pods, podSets, partners } from '@naploo/db/schema';
import { eq } from 'drizzle-orm';

export type BookingEvent = 'received' | 'confirmed' | 'cancelled' | 'checked_in' | 'checked_out';

export async function notifyBookingEvent(bookingId: string, event: BookingEvent, extra: { refundAmount?: number } = {}): Promise<void> {
  try {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
    if (!b) return;
    const [u] = await db.select().from(users).where(eq(users.id, b.userId));
    if (!u || (!u.phone && !u.email)) return;

    let partnerId: string | null | undefined;
    let unitLabel = '';
    if (b.roomId) {
      const [r] = await db.select().from(rooms).where(eq(rooms.id, b.roomId));
      partnerId = r?.partnerId;
      unitLabel = r?.name || (r ? `Room ${r.roomNumber}` : '');
    } else if (b.podId) {
      const [pd] = await db.select().from(pods).where(eq(pods.id, b.podId));
      partnerId = pd?.partnerId;
      unitLabel = pd?.displayName || (pd ? `Pod ${pd.podNumber}` : '');
      if (!partnerId && pd?.podSetId) partnerId = (await db.select().from(podSets).where(eq(podSets.id, pd.podSetId)))[0]?.partnerId;
    }
    const hotelName = partnerId ? (await db.select().from(partners).where(eq(partners.id, partnerId)))[0]?.businessName : undefined;

    const url = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3008';
    await fetch(`${url}/notify/booking-event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        bookingNumber: b.bookingNumber,
        bookingType: b.bookingType,
        hotelName,
        unitLabel,
        checkIn: b.checkIn.toISOString(),
        total: String(b.total),
        refundAmount: extra.refundAmount,
        guestName: [u.firstName, u.lastName].filter(Boolean).join(' ') || undefined,
        phone: u.phone || undefined,
        email: u.email || undefined,
      }),
    });
  } catch (e: any) {
    console.warn('notifyBookingEvent failed:', event, bookingId, e?.message);
  }
}
