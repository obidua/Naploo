import { Elysia, t } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { db } from '@naploo/db';
import { bookings, rooms, pods, podSets, partners, payments, users } from '@naploo/db/schema';
import { eq, and, inArray, or, lt, gt, desc, isNull, sql } from 'drizzle-orm';
import { notifyBookingEvent } from '../../_shared/notify';
import { unlockFieldsForOwner } from '../../_shared/unlock';
import { ensureModelColumns, ownerFeeFor, normalizeSource } from '../../_shared/models';
import { ensureFeeTables, stampBookingFee, reverseDistributorShare } from '../../_shared/fees';
ensureModelColumns(db).catch((e: any) => console.error('model columns init failed', e?.message));
ensureFeeTables(db).catch((e: any) => console.error('fee tables init failed', e?.message));

// ─── Revenue / tax config ─────────────────────────────────────
import { isOverlapViolation, OVERLAP_MESSAGE } from '../../_shared/overlap';
const POD_OWNER_SHARE = 0.6; // 60% to pod owner (investor/partner/naploo)
const ROOM_HOTEL_SHARE = 0.82; // ~82% to hotel, rest to Naploo
const ACTIVE_STATUSES = ['pending', 'confirmed', 'checked_in'] as const;
const PAYMENT = process.env.PAYMENT_SERVICE_URL || 'http://127.0.0.1:3003';

// India accommodation GST: <= ₹7500/night => 12%, above => 18%
function gstRateFor(nightlyOrHourly: number, type: 'pod' | 'room'): number {
  if (type === 'pod') return 0.12;
  return nightlyOrHourly > 7500 ? 0.18 : 0.12;
}

// Multi-hour pod pricing (hours -> multiple of the 1-hour rate). Unlisted hours are linear.
// KEEP IN SYNC with apps/web/src/lib/podPricing.ts and apps/mobile/src/utils/podPricing.ts.
const POD_HOUR_MULTIPLIERS: Record<number, number> = { 1: 1, 2: 1.8, 3: 2.5, 4: 3.2, 6: 4.5, 8: 5.5, 12: 7 };
// Coupons are priced on the server only. The client sends a code; any discount amount it sends is ignored.
const BUILT_IN_COUPONS: Record<string, { kind: 'percent' | 'flat'; value: number }> = {
  WELCOME10: { kind: 'percent', value: 10 },
  NAPLOO50: { kind: 'flat', value: 50 },
};
async function couponAmount(rawCode: string | undefined, subtotal: number): Promise<{ code: string | null; amount: number }> {
  const code = (rawCode || '').trim().toUpperCase();
  if (!code || subtotal <= 0) return { code: null, amount: 0 };
  let kind: 'percent' | 'flat' | null = null, value = 0, minAmount = 0, maxDiscount = Infinity;
  const r: any = await db.execute(sql`SELECT kind, value, min_amount, max_discount, starts_at, ends_at, max_uses, uses, status FROM coupons WHERE upper(code) = ${code} LIMIT 1`);
  const row = (Array.isArray(r) ? r : r.rows || [])[0];
  if (row) {
    const now = Date.now();
    if (row.status !== 'active') return { code: null, amount: 0 };
    if (row.starts_at && new Date(row.starts_at).getTime() > now) return { code: null, amount: 0 };
    if (row.ends_at && new Date(row.ends_at).getTime() < now) return { code: null, amount: 0 };
    if (row.max_uses != null && Number(row.uses || 0) >= Number(row.max_uses)) return { code: null, amount: 0 };
    kind = row.kind === 'flat' || row.kind === 'fixed' ? 'flat' : 'percent';
    value = Number(row.value);
    minAmount = Number(row.min_amount || 0);
    if (row.max_discount != null) maxDiscount = Number(row.max_discount);
  } else if (BUILT_IN_COUPONS[code]) {
    ({ kind, value } = BUILT_IN_COUPONS[code]);
  } else {
    return { code: null, amount: 0 };
  }
  if (subtotal < minAmount) return { code: null, amount: 0 };
  let amount = kind === 'percent' ? round2((subtotal * value) / 100) : round2(value);
  amount = Math.min(amount, maxDiscount, subtotal);
  return amount > 0 ? { code, amount } : { code: null, amount: 0 };
}

function podHourMultiplier(hours: number): number {
  return POD_HOUR_MULTIPLIERS[hours] ?? hours;
}


// ─── Access control ────────────────────────────────────────────
// The gateway sets x-user-id / x-user-role from the verified JWT (never from the client).
const ADMIN_ROLES = ['admin', 'super_admin'];
type Access = { ok: boolean; admin: boolean; owner: boolean; partner: boolean };

async function bookingAccess(b: typeof bookings.$inferSelect, headers: Record<string, unknown>): Promise<Access> {
  const uid = headers['x-user-id'] as string | undefined;
  const role = headers['x-user-role'] as string | undefined;
  if (!uid) return { ok: false, admin: false, owner: false, partner: false };
  const admin = !!role && ADMIN_ROLES.includes(role);
  const owner = b.userId === uid;
  let partner = false;
  if (!admin && !owner && role === 'partner') {
    const [mine] = await db.select({ id: partners.id }).from(partners).where(eq(partners.userId, uid));
    if (mine) {
      let partnerId: string | null | undefined;
      if (b.roomId) partnerId = (await db.select({ p: rooms.partnerId }).from(rooms).where(eq(rooms.id, b.roomId)))[0]?.p;
      else if (b.podId) {
        const [pd] = await db.select({ p: pods.partnerId, setId: pods.podSetId }).from(pods).where(eq(pods.id, b.podId));
        partnerId = pd?.p;
        if (!partnerId && pd?.setId) partnerId = (await db.select({ p: podSets.partnerId }).from(podSets).where(eq(podSets.id, pd.setId)))[0]?.p;
      }
      partner = !!partnerId && partnerId === mine.id;
    }
  }
  return { ok: admin || owner || partner, admin, owner, partner };
}

function forbid(set: any) {
  set.status = 403;
  return { success: false, message: 'You do not have access to this booking' };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Many guests avoid the number 13, so a booking number never contains it.
function genBookingNumber(): string {
  for (;;) {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.floor(100 + Math.random() * 900);
    const code = `NPL${ts}${rand}`;
    if (!code.includes('13')) return code;
  }
}

function cancellationRefundAmount(booking: typeof bookings.$inferSelect, now = new Date()) {
  if (booking.status === 'checked_in') return { amount: 0, policy: 'no_refund_after_check_in' };
  const checkIn = new Date(booking.checkIn);
  const hoursBeforeCheckIn = (checkIn.getTime() - now.getTime()) / 36e5;
  const total = Number(booking.total);
  if (hoursBeforeCheckIn >= 2) return { amount: round2(total), policy: 'full_refund_2h_before_check_in' };
  if (hoursBeforeCheckIn > 0) return { amount: round2(total * 0.5), policy: 'half_refund_before_check_in' };
  return { amount: 0, policy: 'no_refund_after_check_in_time' };
}

async function initiateCancellationRefund(booking: typeof bookings.$inferSelect, reason: string | null, headers: Record<string, unknown>) {
  const policy = cancellationRefundAmount(booking);
  if (policy.amount <= 0) return { attempted: false, amount: 0, policy: policy.policy };
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(
      booking.groupId
        ? inArray(payments.bookingId, (await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.groupId, booking.groupId))).map((r) => r.id))
        : eq(payments.bookingId, booking.id),
      inArray(payments.status, ['completed', 'partially_refunded'] as any)
    ))
    .limit(1);
  if (!payment) return { attempted: false, amount: policy.amount, policy: policy.policy, message: 'No refundable completed payment found' };

  try {
    const res = await fetch(`${PAYMENT}/payments/${payment.id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: policy.amount,
        reason: reason || `Booking cancelled: ${policy.policy}`,
        source: 'booking_cancel',
        initiatedBy: headers['x-user-id'] || null,
        initiatedByRole: headers['x-user-role'] || 'customer',
      }),
    });
    const data = await res.json().catch(async () => ({ message: await res.text() }));
    return { attempted: true, amount: policy.amount, policy: policy.policy, ok: res.ok, response: data };
  } catch (e: any) {
    return { attempted: true, amount: policy.amount, policy: policy.policy, ok: false, message: e?.message || 'Refund call failed' };
  }
}

// Find bookings for a given inventory id that overlap [checkIn, checkOut)
async function overlappingBookings(column: 'roomId' | 'podId', id: string, checkIn: Date, checkOut: Date) {
  const col = column === 'roomId' ? bookings.roomId : bookings.podId;
  return db
    .select({ id: bookings.id, podId: bookings.podId, roomId: bookings.roomId })
    .from(bookings)
    .where(
      and(
        eq(col, id),
        inArray(bookings.status, ACTIVE_STATUSES as unknown as string[]),
        lt(bookings.checkIn, checkOut),
        gt(bookings.checkOut, checkIn)
      )
    );
}

const app = new Elysia()
  .use(cors({ origin: true, credentials: true }))
  .onError(({ error, set }) => {
    if (isOverlapViolation(error)) { set.status = 409; return { success: false, message: OVERLAP_MESSAGE }; }
  })
  .use(
    swagger({
      path: '/swagger',
      documentation: { info: { title: 'Naploo Booking Service', version: '1.0.0', description: 'Pod (hourly) & room (nightly) bookings' } },
    })
  )

  .get('/health', () => ({ status: 'healthy', service: 'booking-service', timestamp: new Date().toISOString() }))

  // ─── Availability check ─────────────────────────────────────
  // Room: GET /availability/room?roomId=&checkIn=&checkOut=
  .get(
    '/availability/room',
    async ({ query, set }) => {
      const [room] = await db.select().from(rooms).where(eq(rooms.id, query.roomId));
      if (!room) {
        set.status = 404;
        return { success: false, message: 'Room not found' };
      }
      const checkIn = new Date(query.checkIn);
      const checkOut = new Date(query.checkOut);
      if (!(checkIn < checkOut)) {
        set.status = 400;
        return { success: false, message: 'checkOut must be after checkIn' };
      }
      const overlaps = await overlappingBookings('roomId', room.id, checkIn, checkOut);
      const available = room.isActive && room.status !== 'maintenance' && overlaps.length === 0;
      return { success: true, available, roomId: room.id };
    },
    { query: t.Object({ roomId: t.String(), checkIn: t.String(), checkOut: t.String() }) }
  )

  // Batch: which of these pods / rooms are NOT bookable for their window, in one round trip.
  // GET /availability/busy?podIds=a,b&podIn=&podOut=&roomIds=c,d&roomIn=&roomOut=
  // Same rules as the single checks above: a pod is busy if its status is not 'available' or a live booking overlaps;
  // a room is busy if inactive, in maintenance, or a live booking overlaps. Unknown ids are left out (never reported busy).
  .get(
    '/availability/busy',
    async ({ query, set }) => {
      const list = (v?: string) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 200) : []);
      const podIds = list(query.podIds);
      const roomIds = list(query.roomIds);
      const busy: string[] = [];
      const window = (a?: string, b?: string) => {
        const i = a ? new Date(a) : null;
        const o = b ? new Date(b) : null;
        return i && o && !isNaN(i.getTime()) && !isNaN(o.getTime()) && i < o ? { i, o } : null;
      };
      const pw = podIds.length ? window(query.podIn, query.podOut) : null;
      const rw = roomIds.length ? window(query.roomIn, query.roomOut) : null;
      if ((podIds.length && !pw) || (roomIds.length && !rw)) {
        set.status = 400;
        return { success: false, message: 'Each window needs a valid start before its end' };
      }
      const overlapCond = (w: { i: Date; o: Date }) =>
        and(inArray(bookings.status, ACTIVE_STATUSES as unknown as string[]), lt(bookings.checkIn, w.o), gt(bookings.checkOut, w.i));
      if (pw) {
        const [rows, taken] = await Promise.all([
          db.select({ id: pods.id, status: pods.status }).from(pods).where(inArray(pods.id, podIds)),
          db.select({ podId: bookings.podId }).from(bookings).where(and(inArray(bookings.podId, podIds), overlapCond(pw))),
        ]);
        const takenSet = new Set(taken.map((x) => x.podId));
        for (const r of rows) if (r.status !== 'available' || takenSet.has(r.id)) busy.push(r.id);
      }
      if (rw) {
        const [rows, taken] = await Promise.all([
          db.select({ id: rooms.id, status: rooms.status, isActive: rooms.isActive }).from(rooms).where(inArray(rooms.id, roomIds)),
          db.select({ roomId: bookings.roomId }).from(bookings).where(and(inArray(bookings.roomId, roomIds), overlapCond(rw))),
        ]);
        const takenSet = new Set(taken.map((x) => x.roomId));
        for (const r of rows) if (!r.isActive || r.status === 'maintenance' || takenSet.has(r.id)) busy.push(r.id);
      }
      return { success: true, busy };
    },
    {
      query: t.Object({
        podIds: t.Optional(t.String()),
        podIn: t.Optional(t.String()),
        podOut: t.Optional(t.String()),
        roomIds: t.Optional(t.String()),
        roomIn: t.Optional(t.String()),
        roomOut: t.Optional(t.String()),
      }),
    }
  )

  // Pod (single): returns whether THIS pod is free for the window
  .get(
    '/availability/pod',
    async ({ query, set }) => {
      const [pod] = await db.select().from(pods).where(eq(pods.id, query.podId));
      if (!pod) {
        set.status = 404;
        return { success: false, message: 'Pod not found' };
      }
      const checkIn = new Date(query.checkIn);
      const checkOut = new Date(query.checkOut);
      if (!(checkIn < checkOut)) {
        set.status = 400;
        return { success: false, message: 'checkOut must be after checkIn' };
      }
      if (pod.status !== 'available') {
        return { success: true, available: false, podId: pod.id, reason: `pod status: ${pod.status}` };
      }
      const overlaps = await overlappingBookings('podId', pod.id, checkIn, checkOut);
      return { success: true, available: overlaps.length === 0, podId: pod.id };
    },
    { query: t.Object({ podId: t.String(), checkIn: t.String(), checkOut: t.String() }) }
  )

  // Pod set: returns whether any pod in the set is free for the window
  .get(
    '/availability/pod-set',
    async ({ query, set }) => {
      const [podSet] = await db.select().from(podSets).where(eq(podSets.id, query.podSetId));
      if (!podSet) {
        set.status = 404;
        return { success: false, message: 'Pod set not found' };
      }
      const checkIn = new Date(query.checkIn);
      const checkOut = new Date(query.checkOut);
      if (!(checkIn < checkOut)) {
        set.status = 400;
        return { success: false, message: 'checkOut must be after checkIn' };
      }
      const setPods = await db
        .select()
        .from(pods)
        .where(and(eq(pods.podSetId, podSet.id), eq(pods.status, 'available')));

      let freePod: string | null = null;
      for (const pod of setPods) {
        const overlaps = await overlappingBookings('podId', pod.id, checkIn, checkOut);
        if (overlaps.length === 0) {
          freePod = pod.id;
          break;
        }
      }
      return { success: true, available: freePod !== null, podSetId: podSet.id, freePodId: freePod, totalPods: setPods.length };
    },
    { query: t.Object({ podSetId: t.String(), checkIn: t.String(), checkOut: t.String() }) }
  )

  // ─── Quote (price preview, no booking) ──────────────────────
  .post(
    '/quote',
    async ({ body, set }) => {
      const quote = await computeQuote(body, set);
      return quote;
    },
    {
      body: t.Object({
        bookingType: t.Union([t.Literal('pod'), t.Literal('room')]),
        roomId: t.Optional(t.String()),
        podId: t.Optional(t.String()),
        podSetId: t.Optional(t.String()),
        checkIn: t.String(),
        hours: t.Optional(t.Number()),
        nights: t.Optional(t.Number()),
        guestCount: t.Optional(t.Number()),
        couponCode: t.Optional(t.String()),
        couponDiscount: t.Optional(t.Number()), // ignored: the server prices coupons
      }),
    }
  )

  // ─── Create booking ─────────────────────────────────────────
  .post(
    '/bookings',
    async ({ body, set, headers }) => {
      // Prefer the gateway-verified identity over any client-supplied userId
      const userId = (headers['x-user-id'] as string) || body.userId;
      const quote = await computeQuote(body, set);
      if (!quote.success) return quote;

      // Re-check availability and lock a specific pod / confirm the room
      let podId: string | null = null;
      let roomId: string | null = null;
      const checkIn = new Date(body.checkIn);
      const checkOut = quote.checkOut;
      // an hourly pod stay cannot start in the past (10 minutes of slack for slow checkouts)
      if (body.bookingType === 'pod' && checkIn.getTime() < Date.now() - 10 * 60000) {
        set.status = 400;
        return { success: false, message: 'This start time has already passed. Pick a later time.' };
      }

      if (body.bookingType === 'pod') {
        // Preferred path: caller specified a single pod (single bunk)
        if (body.podId) {
          const [pod] = await db.select().from(pods).where(eq(pods.id, body.podId));
          if (!pod) {
            set.status = 404;
            return { success: false, message: 'Pod not found' };
          }
          if (pod.status !== 'available') {
            set.status = 409;
            return { success: false, message: `Pod is ${pod.status}` };
          }
          const cap = pod.maxOccupancy ?? 1;
          if ((body.guestCount ?? 1) > cap) {
            set.status = 400;
            return { success: false, message: `This ${pod.podType} pod fits up to ${cap} guest${cap > 1 ? 's' : ''}.` };
          }
          const overlaps = await overlappingBookings('podId', pod.id, checkIn, checkOut);
          if (overlaps.length > 0) {
            set.status = 409;
            return { success: false, message: 'This pod is already booked for the selected time' };
          }
          podId = pod.id;
        } else {
          // Legacy fallback: pick first free pod in the set
          const setPods = await db
            .select()
            .from(pods)
            .where(and(eq(pods.podSetId, body.podSetId!), eq(pods.status, 'available')));
          for (const pod of setPods) {
            const overlaps = await overlappingBookings('podId', pod.id, checkIn, checkOut);
            if (overlaps.length === 0) {
              podId = pod.id;
              break;
            }
          }
          if (!podId) {
            set.status = 409;
            return { success: false, message: 'No pods available for the selected time' };
          }
        }
      } else {
        const overlaps = await overlappingBookings('roomId', body.roomId!, checkIn, checkOut);
        if (overlaps.length > 0) {
          set.status = 409;
          return { success: false, message: 'Room is not available for the selected dates' };
        }
        roomId = body.roomId!;
      }

      const [created] = await db
        .insert(bookings)
        .values({
          bookingNumber: genBookingNumber(),
          userId,
          bookingType: body.bookingType,
          podId,
          roomId,
          guestCount: body.guestCount ?? 1,
          guestNames: body.guestNames ? JSON.stringify(body.guestNames) : null,
          checkIn,
          checkOut,
          hours: body.bookingType === 'pod' ? quote.units : null,
          nights: body.bookingType === 'room' ? quote.units : null,
          baseRate: String(quote.baseRate),
          subtotal: String(quote.subtotal),
          discount: String(quote.discount),
          gst: String(quote.gst),
          total: String(quote.total),
          ownerShare: String(quote.ownerShare),
          naplooShare: String(quote.naplooShare),
          couponCode: quote.couponCode ?? null,
          couponDiscount: String(quote.discount),
          status: 'pending',
          specialRequests: body.specialRequests,
        })
        .returning();

      if (quote.couponCode) db.execute(sql`UPDATE coupons SET uses = COALESCE(uses, 0) + 1 WHERE upper(code) = ${quote.couponCode}`).catch(() => {});
      if (body.bookingType === 'pod') await stampBookingFee(db, created.id, (quote as any).source, (quote as any).feePercent, (quote as any).feeModel);
      notifyBookingEvent(created.id, 'received').catch(() => {});
      set.status = 201;
      return { success: true, booking: created };
    },
    {
      body: t.Object({
        userId: t.Optional(t.String()),
        bookingType: t.Union([t.Literal('pod'), t.Literal('room')]),
        roomId: t.Optional(t.String()),
        podId: t.Optional(t.String()),
        podSetId: t.Optional(t.String()),
        checkIn: t.String(),
        hours: t.Optional(t.Number()),
        nights: t.Optional(t.Number()),
        guestCount: t.Optional(t.Number()),
        guestNames: t.Optional(t.Array(t.String())),
        couponCode: t.Optional(t.String()),
        couponDiscount: t.Optional(t.Number()),
        specialRequests: t.Optional(t.String()),
      }),
    }
  )


  // ─── Book several pods in one go (seat-map multi-select) ────
  // All-or-nothing: every pod must be free, otherwise nothing is booked. The bookings share a group id
  // and are paid with one payment (primary = first booking).
  .post(
    '/bookings/group',
    async ({ body, set, headers }) => {
      const userId = headers['x-user-id'] as string | undefined;
      if (!userId) { set.status = 401; return { success: false, message: 'Authentication required' }; }
      const podIds = [...new Set(body.podIds)];
      if (podIds.length < 1 || podIds.length > 8) {
        set.status = 400;
        return { success: false, message: 'Select between 1 and 8 pods' };
      }
      const checkIn = new Date(body.checkIn);
      if (checkIn.getTime() < Date.now() - 10 * 60000) {
        set.status = 400;
        return { success: false, message: 'This start time has already passed. Pick a later time.' };
      }
      // guests must fit in the pods picked (single 1, double 2, king 3 unless the owner set another number)
      {
        const capRows = await db.select({ id: pods.id, cap: pods.maxOccupancy }).from(pods).where(inArray(pods.id, podIds));
        const totalCap = capRows.reduce((a: number, r: any) => a + (r.cap ?? 1), 0);
        if ((body.guestCount ?? 1) > totalCap) {
          set.status = 400;
          return { success: false, message: `The pods you picked fit up to ${totalCap} guest${totalCap > 1 ? 's' : ''}. Pick more pods or reduce the guests.` };
        }
      }
      const groupId = crypto.randomUUID();
      const prepared: { podId: string; quote: any }[] = [];
      for (let i = 0; i < podIds.length; i++) {
        const podId = podIds[i];
        const quote: any = await computeQuote({ bookingType: 'pod', podId, checkIn: body.checkIn, hours: body.hours, source: (body as any).source, couponCode: i === 0 ? body.couponCode : undefined }, set);
        if (!quote.success) return quote;
        const [pod] = await db.select().from(pods).where(eq(pods.id, podId));
        if (!pod || pod.status !== 'available') {
          set.status = 409;
          return { success: false, message: `Pod ${pod?.podNumber ?? ''} is not available`, podId };
        }
        const overlaps = await overlappingBookings('podId', podId, checkIn, quote.checkOut);
        if (overlaps.length > 0) {
          set.status = 409;
          return { success: false, message: `Pod ${pod.podNumber} was just booked by someone else`, podId };
        }
        prepared.push({ podId, quote });
      }
      let created: any[] = [];
      try {
        created = await db.transaction(async (tx) => {
          const rows: any[] = [];
          for (const { podId, quote } of prepared) {
            const [row] = await tx.insert(bookings).values({
              bookingNumber: genBookingNumber(),
              groupId,
              userId,
              bookingType: 'pod',
              podId,
              roomId: null,
              guestCount: body.guestCount ?? 1,
              checkIn,
              checkOut: quote.checkOut,
              hours: quote.units,
              baseRate: String(quote.baseRate),
              subtotal: String(quote.subtotal),
              discount: String(quote.discount),
              gst: String(quote.gst),
              total: String(quote.total),
              ownerShare: String(quote.ownerShare),
              naplooShare: String(quote.naplooShare),
              couponCode: quote.couponCode ?? null,
              couponDiscount: String(quote.discount),
              status: 'pending',
              specialRequests: body.specialRequests,
            }).returning();
            rows.push(row);
          }
          return rows;
        });
      } catch (e: any) {
        if (isOverlapViolation(e)) { set.status = 409; return { success: false, message: OVERLAP_MESSAGE }; }
        throw e;
      }
      if (prepared[0].quote.couponCode) db.execute(sql`UPDATE coupons SET uses = COALESCE(uses, 0) + 1 WHERE upper(code) = ${prepared[0].quote.couponCode}`).catch(() => {});
      for (let i = 0; i < created.length; i++) {
        const q = prepared[i].quote;
        await stampBookingFee(db, created[i].id, q.source, q.feePercent, q.feeModel);
      }
      for (const b of created) notifyBookingEvent(b.id, 'received').catch(() => {});
      set.status = 201;
      const total = Math.round(created.reduce((a, b) => a + Number(b.total), 0) * 100) / 100;
      return { success: true, groupId, primaryBookingId: created[0].id, total, count: created.length, bookings: created };
    },
    {
      body: t.Object({
        podIds: t.Array(t.String()),
        checkIn: t.String(),
        hours: t.Number(),
        guestCount: t.Optional(t.Number()),
        couponCode: t.Optional(t.String()),
        specialRequests: t.Optional(t.String()),
      }),
    }
  )

  // ─── List bookings for a user ───────────────────────────────
  .get(
    '/bookings',
    async ({ query, headers }) => {
      const userId = (headers['x-user-id'] as string) || query.userId;
      const rows = await db
        .select()
        .from(bookings)
        .where(eq(bookings.userId, userId))
        .orderBy(desc(bookings.createdAt));
      const enriched = (await enrich(rows)).map((e: any, i: number) => ({ ...e, ...unlockFieldsForOwner(rows[i] as any) }));
      return { success: true, count: enriched.length, bookings: enriched };
    },
    { query: t.Object({ userId: t.Optional(t.String()) }) }
  )

  // ─── Bookings for a partner (portal) ────────────────────────
  .get('/partner/:partnerId/bookings', async ({ params, headers, set }) => {
    const uid = headers['x-user-id'] as string | undefined;
    const role = headers['x-user-role'] as string | undefined;
    if (!uid) { set.status = 401; return { success: false, message: 'Authentication required' }; }
    if (!(role && ADMIN_ROLES.includes(role))) {
      const [mine] = await db.select({ id: partners.id }).from(partners).where(and(eq(partners.userId, uid), eq(partners.id, params.partnerId)));
      if (!mine) { set.status = 403; return { success: false, message: 'You do not have access to this property' }; }
    }
    const pRooms = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.partnerId, params.partnerId));
    const pSets = await db.select({ id: podSets.id }).from(podSets).where(eq(podSets.partnerId, params.partnerId));
    const setIds = pSets.map((s) => s.id);
    const pPods = await db
      .select({ id: pods.id })
      .from(pods)
      .where(or(eq(pods.partnerId, params.partnerId), setIds.length ? inArray(pods.podSetId, setIds) : eq(pods.partnerId, params.partnerId)));
    const roomIds = pRooms.map((r) => r.id);
    const podIds = pPods.map((p) => p.id);
    if (!roomIds.length && !podIds.length) return { success: true, count: 0, bookings: [] };

    const filters = [];
    if (roomIds.length) filters.push(inArray(bookings.roomId, roomIds));
    if (podIds.length) filters.push(inArray(bookings.podId, podIds));
    const rows = await db.select().from(bookings).where(or(...filters)).orderBy(desc(bookings.createdAt));
    const enriched = await enrich(rows);
    return { success: true, count: enriched.length, bookings: enriched };
  })

  // ─── Get one booking ────────────────────────────────────────
  .get('/bookings/:id', async ({ params, headers, set }) => {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b) {
      set.status = 404;
      return { success: false, message: 'Booking not found' };
    }
    if (!(await bookingAccess(b, headers as Record<string, unknown>)).ok) return forbid(set);
    const access = await bookingAccess(b, headers as Record<string, unknown>);
    const [enriched] = await enrich([b]);
    // Pods booked together share one payment: tell the page about the whole group, not just this booking.
    let group: any = null;
    if (b.groupId) {
      const members = await db.select().from(bookings).where(eq(bookings.groupId, b.groupId));
      if (members.length > 1) {
        const em = await enrich(members);
        const sum = (k: string) => Math.round(members.reduce((a: number, m: any) => a + Number(m[k] ?? 0), 0) * 100) / 100;
        group = {
          count: members.length,
          subtotal: sum('subtotal'),
          gst: sum('gst'),
          total: sum('total'),
          labels: em.map((m: any) => m.unit?.podNumber).filter(Boolean),
        };
      }
    }
    const out = access.owner ? { ...enriched, ...unlockFieldsForOwner(b as any) } : enriched;
    return { success: true, booking: group ? { ...out, group } : out };
  })

  // ─── Reviews: a guest rates a stay after check-out ──────────
  .get('/bookings/:id/review', async ({ params, headers, set }) => {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    if (!(await bookingAccess(b, headers as Record<string, unknown>)).ok) return forbid(set);
    const r: any = await db.execute(sql`SELECT id, rating, title, body, partner_reply, created_at FROM reviews WHERE booking_id = ${b.id} LIMIT 1`);
    const row = (r.rows ?? r)[0];
    return { success: true, canReview: b.status === 'checked_out' && !row, review: row || null };
  })

  .post('/bookings/:id/review', async ({ params, body, headers, set }) => {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    const access = await bookingAccess(b, headers as Record<string, unknown>);
    if (!access.owner) return forbid(set);
    if (b.status !== 'checked_out') { set.status = 409; return { success: false, message: 'You can review a stay after you have checked out' }; }
    if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) { set.status = 400; return { success: false, message: 'Rating must be 1 to 5' }; }
    const partnerId = await partnerIdOfBooking(b);
    if (!partnerId) { set.status = 409; return { success: false, message: 'This booking has no property to review' }; }
    const title = body.title?.trim().slice(0, 200) || null;
    const text = body.body?.trim().slice(0, 2000) || null;
    const ins: any = await db.execute(sql`
      INSERT INTO reviews (booking_id, partner_id, user_id, rating, title, body, status)
      VALUES (${b.id}, ${partnerId}, ${b.userId}, ${body.rating}, ${title}, ${text}, 'published')
      ON CONFLICT (booking_id) WHERE booking_id IS NOT NULL DO NOTHING
      RETURNING id`);
    if (!(ins.rows ?? ins).length) { set.status = 409; return { success: false, message: 'You have already reviewed this stay' }; }
    await db.execute(sql`
      UPDATE partners SET rating = sub.avg, total_reviews = sub.cnt
      FROM (SELECT ROUND(AVG(rating)::numeric, 1) AS avg, COUNT(*)::int AS cnt FROM reviews WHERE partner_id = ${partnerId} AND status = 'published') sub
      WHERE partners.id = ${partnerId}`);
    return { success: true };
  }, { body: t.Object({ rating: t.Number(), title: t.Optional(t.String()), body: t.Optional(t.String()) }) })

  // ─── Tax invoice for a paid booking (HTML, printable / save as PDF) ───
  .get('/bookings/:id/invoice', async ({ params, headers, set }) => {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    if (!(await bookingAccess(b, headers as Record<string, unknown>)).ok) return forbid(set);
    if (!['confirmed', 'checked_in', 'checked_out'].includes(b.status)) {
      set.status = 409;
      return { success: false, message: 'An invoice is available once the booking is confirmed' };
    }
    const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
    const inr = (n: number) => '\u20B9' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let partnerId: string | null | undefined;
    let unitName = '';
    if (b.roomId) {
      const [r] = await db.select({ p: rooms.partnerId, name: rooms.name }).from(rooms).where(eq(rooms.id, b.roomId));
      partnerId = r?.p; unitName = r?.name || 'Room';
    } else if (b.podId) {
      const [pd] = await db.select({ p: pods.partnerId, setId: pods.podSetId, name: pods.displayName }).from(pods).where(eq(pods.id, b.podId));
      partnerId = pd?.p; unitName = pd?.name || 'Sleep pod';
      if (!partnerId && pd?.setId) partnerId = (await db.select({ p: podSets.partnerId }).from(podSets).where(eq(podSets.id, pd.setId)))[0]?.p;
    }
    const [partner] = partnerId ? await db.select().from(partners).where(eq(partners.id, partnerId)) : [];
    const [guest] = await db.select().from(users).where(eq(users.id, b.userId));
    const [paid] = await db.select({ method: payments.paymentMethod, amount: payments.amount })
      .from(payments)
      .where(and(eq(payments.bookingId, b.id), inArray(payments.status, ['completed', 'partially_refunded'] as any)))
      .limit(1);

    const subtotal = Number(b.subtotal), extra = Number(b.extraCharges || 0), disc = Number(b.discount || 0) + Number(b.couponDiscount || 0);
    const gst = Number(b.gst), total = Number(b.total);
    const taxable = Math.max(0, total - gst);
    const rate = taxable > 0 ? Math.round((gst / taxable) * 100) : 12;
    const dt = (d: Date) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
    const stay = b.bookingType === 'room' ? `${b.nights || 1} night${(b.nights || 1) > 1 ? 's' : ''}` : `${b.hours || 1} hour${(b.hours || 1) > 1 ? 's' : ''}`;
    const guestName = `${guest?.firstName ?? ''} ${guest?.lastName ?? ''}`.trim() || guest?.phone || 'Guest';
    const invNo = 'INV-' + b.bookingNumber;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Invoice ${esc(invNo)}</title>
<style>
body{font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:760px;margin:28px auto;color:#1f2a27;padding:0 20px;font-size:13px}
.top{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #0f5a47;padding-bottom:16px;margin-bottom:18px}
.brand{font-size:22px;font-weight:700;color:#0f5a47}.muted{color:#5f6b67}
h2{font-size:12px;color:#5f6b67;margin:18px 0 6px;font-weight:600}
table{width:100%;border-collapse:collapse}th{text-align:left;background:#eef5f2;padding:8px}td{padding:8px;border-bottom:1px solid #e6ebe9}
.r{text-align:right}.tot{width:300px;margin-left:auto;margin-top:12px}.tot td{border:0;padding:4px 8px}.tot .g td{border-top:2px solid #1f2a27;font-weight:700;font-size:15px}
.foot{margin-top:28px;border-top:1px solid #e6ebe9;padding-top:10px;font-size:11px;color:#5f6b67;text-align:center}
button{background:#0f5a47;color:#fff;border:0;border-radius:6px;padding:8px 16px;font-size:13px;cursor:pointer}@media print{button{display:none}}
</style></head><body>
<div class="r" style="margin-bottom:10px"><button onclick="window.print()">Print or save as PDF</button></div>
<div class="top"><div>
<div class="brand">${esc(partner?.businessName ?? 'Naploo stay')}</div>
<div class="muted">${esc(partner?.address ?? '')}<br>${esc(partner?.city ?? '')}${partner?.state ? ', ' + esc(partner.state) : ''} ${esc(partner?.pincode ?? '')}</div>
${partner?.gstNumber ? `<div><b>GSTIN:</b> ${esc(partner.gstNumber)}</div>` : ''}
</div><div class="r"><div class="muted">Tax invoice</div><div style="font-size:18px;font-weight:700">${esc(invNo)}</div>
<div class="muted">Date: ${esc(dt(b.createdAt))}</div><div class="muted">Booking: ${esc(b.bookingNumber)}</div></div></div>
<div style="display:flex;justify-content:space-between;gap:20px"><div><h2>Billed to</h2>${esc(guestName)}<br>${esc(guest?.phone ?? '')}<br>${esc(guest?.email ?? '')}</div>
<div><h2>Stay</h2>${esc(unitName)}<br>In: ${esc(dt(b.checkIn))}<br>Out: ${esc(dt(b.checkOut))}</div></div>
<h2>Charges</h2>
<table><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody>
<tr><td>${esc(unitName)}, ${esc(stay)}</td><td class="r">${inr(subtotal)}</td></tr>
${extra > 0 ? `<tr><td>Extra charges</td><td class="r">${inr(extra)}</td></tr>` : ''}
${disc > 0 ? `<tr><td>Discount${b.couponCode ? ' (' + esc(b.couponCode) + ')' : ''}</td><td class="r">-${inr(disc)}</td></tr>` : ''}
</tbody></table>
<table class="tot"><tr><td>Taxable value</td><td class="r">${inr(taxable)}</td></tr>
<tr><td>GST @ ${rate}%</td><td class="r">${inr(gst)}</td></tr>
<tr class="g"><td>Total</td><td class="r">${inr(total)}</td></tr></table>
<h2>Payment</h2><div>${paid ? `Paid online${paid.method ? ' (' + esc(String(paid.method).toUpperCase()) + ')' : ''}: ${inr(Number(paid.amount))}` : 'Payable at the property'}</div>
<div class="foot">This is a computer-generated invoice and needs no signature.<br>Booked through Naploo.</div>
</body></html>`;
    return { success: true, invoiceNumber: invNo, html };
  })

  // ─── What would cancelling refund? (shown before the guest confirms) ───
  .get('/bookings/:id/cancellation-quote', async ({ params, headers, set }) => {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b) { set.status = 404; return { success: false, message: 'Booking not found' }; }
    if (!(await bookingAccess(b, headers as Record<string, unknown>)).ok) return forbid(set);
    if (['cancelled', 'checked_out', 'no_show', 'checked_in'].includes(b.status)) {
      return { success: true, cancellable: false, message: b.status === 'checked_in' ? 'You are already checked in' : `This booking is ${b.status.replace('_', ' ')}` };
    }
    const policy = cancellationRefundAmount(b);
    const [paid] = await db
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.bookingId, b.id), inArray(payments.status, ['completed', 'partially_refunded'] as any)))
      .limit(1);
    return {
      success: true,
      cancellable: true,
      paidOnline: !!paid,
      refundAmount: paid ? policy.amount : 0,
      policy: policy.policy,
      total: Number(b.total),
    };
  })

  // ─── Cancel ─────────────────────────────────────────────────
  .post('/bookings/:id/cancel', async ({ params, body, headers, set }) => {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, params.id));
    if (!b) {
      set.status = 404;
      return { success: false, message: 'Booking not found' };
    }
    if (!(await bookingAccess(b, headers as Record<string, unknown>)).ok) return forbid(set);
    if (['cancelled', 'checked_out', 'no_show'].includes(b.status)) {
      set.status = 400;
      return { success: false, message: `Cannot cancel a ${b.status} booking` };
    }
    const [updated] = await db
      .update(bookings)
      .set({ status: 'cancelled', cancelledAt: new Date(), cancelReason: body?.reason ?? null, updatedAt: new Date() })
      .where(eq(bookings.id, params.id))
      .returning();
    reverseDistributorShare(db, params.id).catch(() => {});
    const refund = await initiateCancellationRefund(b, body?.reason ?? null, headers as Record<string, unknown>);
    notifyBookingEvent(b.id, 'cancelled', { refundAmount: (refund as any)?.attempted ? Number((refund as any).amount) : undefined }).catch(() => {});
    return { success: true, booking: updated, refund };
  }, { body: t.Optional(t.Object({ reason: t.Optional(t.String()) })) })

  // ─── Status transitions (confirm / check-in / check-out) ────
  .post('/bookings/:id/confirm', async ({ params, headers, set }) => staffTransition(params.id, 'confirmed', headers, set))
  .post('/bookings/:id/check-in', async ({ params, headers, set }) => staffTransition(params.id, 'checked_in', headers, set, { actualCheckIn: new Date() }))
  .post('/bookings/:id/check-out', async ({ params, headers, set }) => staffTransition(params.id, 'checked_out', headers, set, { actualCheckOut: new Date() }))

  .listen({
    hostname: process.env.BOOKING_SERVICE_HOST || '127.0.0.1',
    port: Number(process.env.BOOKING_SERVICE_PORT || 3002),
  });


// ─── Housekeeping job: free inventory held by bookings that will never happen ───
// 1. Online payment started but never finished: cancel after 30 minutes.
// 2. Nobody arrived: pods 30 minutes after the slot start, rooms once the whole stay has passed -> no_show.
// Pay-at-property bookings stay pending until their slot passes, so a guest can still pay at the desk.
const PAYMENT_HOLD_MS = 30 * 60 * 1000;
const POD_GRACE_MS = 30 * 60 * 1000;

async function expireStaleBookings() {
  try {
    const now = Date.now();
    const pendingOld = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.status, 'pending'), lt(bookings.createdAt, new Date(now - PAYMENT_HOLD_MS))));
    let abandoned = 0;
    if (pendingOld.length) {
      const ids = pendingOld.map((b) => b.id);
      const pays = await db.select({ bookingId: payments.bookingId, status: payments.status }).from(payments).where(inArray(payments.bookingId, ids));
      const attempted = new Set(pays.map((p) => p.bookingId));
      const paid = new Set(pays.filter((p) => ['completed', 'partially_refunded'].includes(p.status as string)).map((p) => p.bookingId));
      const toCancel = ids.filter((id) => attempted.has(id) && !paid.has(id));
      if (toCancel.length) {
        await db
          .update(bookings)
          .set({ status: 'cancelled', cancelledAt: new Date(), cancelReason: 'Online payment was not completed', updatedAt: new Date() })
          .where(and(inArray(bookings.id, toCancel), eq(bookings.status, 'pending')));
        abandoned = toCancel.length;
      }
    }

    const missed = await db
      .update(bookings)
      .set({ status: 'no_show', updatedAt: new Date() })
      .where(
        and(
          inArray(bookings.status, ['pending', 'confirmed'] as any),
          isNull(bookings.actualCheckIn),
          or(
            and(eq(bookings.bookingType, 'pod'), lt(bookings.checkIn, new Date(now - POD_GRACE_MS))),
            and(eq(bookings.bookingType, 'room'), lt(bookings.checkOut, new Date(now)))
          )
        )
      )
      .returning({ id: bookings.id });

    if (abandoned || missed.length) console.log(`booking expiry: ${abandoned} abandoned payment(s) cancelled, ${missed.length} no-show(s)`);
  } catch (e: any) {
    console.error('booking expiry job failed:', e?.message);
  }
}
setTimeout(expireStaleBookings, 10_000);
setInterval(expireStaleBookings, 60_000);


async function partnerIdOfBooking(b: typeof bookings.$inferSelect): Promise<string | null> {
  if (b.roomId) return (await db.select({ p: rooms.partnerId }).from(rooms).where(eq(rooms.id, b.roomId)))[0]?.p ?? null;
  if (b.podId) {
    const [pd] = await db.select({ p: pods.partnerId, setId: pods.podSetId }).from(pods).where(eq(pods.id, b.podId));
    if (pd?.p) return pd.p;
    if (pd?.setId) return (await db.select({ p: podSets.partnerId }).from(podSets).where(eq(podSets.id, pd.setId)))[0]?.p ?? null;
  }
  return null;
}

// No two active bookings for the same pod or room may overlap in time (adjacent slots are fine).
// App code checks first for a friendly message; this is what stops two simultaneous requests.
(async () => {
  try {
    await db.execute(sql`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    for (const [name, col] of [['bookings_no_overlap_pod', 'pod_id'], ['bookings_no_overlap_room', 'room_id']] as const) {
      await db.execute(sql.raw(`DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${name}') THEN
          ALTER TABLE bookings ADD CONSTRAINT ${name}
            EXCLUDE USING gist (${col} WITH =, tsrange(check_in, check_out) WITH &&)
            WHERE (${col} IS NOT NULL AND status IN ('pending', 'confirmed', 'checked_in'));
        END IF; END $$;`));
    }
  } catch (e) {
    console.error('[booking] could not create the no-overlap constraints', e);
  }
})();

// reviews was created by hand on the live database; make sure any fresh database has it too
(async () => {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS reviews (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
      partner_id uuid REFERENCES partners(id) ON DELETE CASCADE,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
      cleanliness integer, comfort integer, staff_score integer, value_score integer,
      title varchar(200), body text, partner_reply text, replied_at timestamptz,
      status varchar(20) NOT NULL DEFAULT 'published',
      created_at timestamptz DEFAULT now())`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_reviews_partner ON reviews (partner_id)`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_booking ON reviews (booking_id) WHERE booking_id IS NOT NULL`);
  } catch (e: any) {
    console.error('reviews table setup failed:', e?.message);
  }
})();

// ─── Shared helpers ───────────────────────────────────────────
// Confirm / check-in / check-out are staff actions: the property's partner or an admin only.
async function staffTransition(id: string, status: string, headers: Record<string, unknown>, set: any, extra: Record<string, unknown> = {}) {
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id));
  if (!b) {
    set.status = 404;
    return { success: false, message: 'Booking not found' };
  }
  const access = await bookingAccess(b, headers);
  if (!(access.admin || access.partner)) return forbid(set);
  const res = await updateStatus(id, status, set, extra);
  const evt = ({ confirmed: 'confirmed', checked_in: 'checked_in', checked_out: 'checked_out' } as const)[status as 'confirmed'];
  if (evt && (res as any)?.success) notifyBookingEvent(id, evt).catch(() => {});
  return res;
}

async function updateStatus(id: string, status: string, set: any, extra: Record<string, unknown> = {}) {
  const [updated] = await db
    .update(bookings)
    .set({ status: status as any, ...extra, updatedAt: new Date() })
    .where(eq(bookings.id, id))
    .returning();
  if (!updated) {
    set.status = 404;
    return { success: false, message: 'Booking not found' };
  }
  if (status === 'cancelled') reverseDistributorShare(db, id).catch(() => {});
  return { success: true, booking: updated };
}

async function computeQuote(body: any, set: any) {
  const checkIn = new Date(body.checkIn);
  if (isNaN(checkIn.getTime())) {
    set.status = 400;
    return { success: false, message: 'Invalid checkIn' } as any;
  }

  if (body.bookingType === 'pod') {
    if (!body.hours) {
      set.status = 400;
      return { success: false, message: 'hours is required for pod bookings' } as any;
    }
    // Caller may supply either podId (preferred) or podSetId (legacy).
    let podSetIdToPrice: string | null = body.podSetId || null;
    let podForPricing: typeof pods.$inferSelect | undefined;
    if (!podSetIdToPrice && body.podId) {
      const [pod] = await db.select().from(pods).where(eq(pods.id, body.podId));
      if (!pod) {
        set.status = 404;
        return { success: false, message: 'Pod not found' } as any;
      }
      podForPricing = pod;
      podSetIdToPrice = pod.podSetId;
    }
    if (!podSetIdToPrice && !podForPricing?.hourlyRate) {
      set.status = 400;
      return { success: false, message: 'podId or podSetId is required for pod bookings' } as any;
    }
    const [podSet] = podSetIdToPrice ? await db.select().from(podSets).where(eq(podSets.id, podSetIdToPrice)) : [];
    if (podSetIdToPrice && !podSet) {
      set.status = 404;
      return { success: false, message: 'Pod set not found' } as any;
    }
    const units = body.hours;
    const baseRate = Number(podForPricing?.hourlyRate ?? podSet?.hourlyRate ?? 150);
    const subtotal = round2(baseRate * podHourMultiplier(units));
    const coupon = await couponAmount(body.couponCode, subtotal);
    const discount = coupon.amount;
    const taxable = Math.max(0, subtotal - discount);
    const gst = round2(taxable * gstRateFor(baseRate, 'pod'));
    const total = round2(taxable + gst);
    // Customers book through Naploo's own site or app, so the source is always a Naploo one.
    const source = normalizeSource(body.source, ['naploo_web', 'naploo_app'], 'naploo_web');
    const feeInfo = await ownerFeeFor(db, podSetIdToPrice, source, checkIn);
    const ownerShare = round2(taxable * feeInfo.ownerRate);
    const naplooShare = round2(taxable - ownerShare);
    const checkOut = new Date(checkIn.getTime() + units * 60 * 60 * 1000);
    return { success: true, bookingType: 'pod', couponCode: coupon.code, units, baseRate, subtotal, discount, gst, total, ownerShare, naplooShare, checkOut, podSetId: podSetIdToPrice, podId: body.podId, source, feePercent: feeInfo.fee, feeModel: feeInfo.feeModel } as any;
  }

  // room
  if (!body.roomId || !body.nights) {
    set.status = 400;
    return { success: false, message: 'roomId and nights are required for room bookings' } as any;
  }
  const [room] = await db.select().from(rooms).where(eq(rooms.id, body.roomId));
  if (!room) {
    set.status = 404;
    return { success: false, message: 'Room not found' } as any;
  }
  const units = body.nights;
  const baseRate = Number(room.dailyRate);
  let subtotal = round2(baseRate * units);
  // extra guest charge beyond room capacity
  let extra = 0;
  if (body.guestCount && body.guestCount > room.maxGuests) {
    extra = round2((body.guestCount - room.maxGuests) * Number(room.extraGuestCharge ?? 0) * units);
    subtotal = round2(subtotal + extra);
  }
  const coupon = await couponAmount(body.couponCode, subtotal);
  const discount = coupon.amount;
  const taxable = Math.max(0, subtotal - discount);
  const gst = round2(taxable * gstRateFor(baseRate, 'room'));
  const total = round2(taxable + gst);
  const ownerShare = round2(taxable * ROOM_HOTEL_SHARE);
  const naplooShare = round2(taxable - ownerShare);
  const checkOut = new Date(checkIn.getTime() + units * 24 * 60 * 60 * 1000);
  return { success: true, bookingType: 'room', couponCode: coupon.code, units, baseRate, extraGuestCharge: extra, subtotal, discount, gst, total, ownerShare, naplooShare, checkOut } as any;
}

// Attach room/pod + hotel context to bookings
async function enrich(rows: any[]) {
  if (!rows.length) return [];
  const roomIds = [...new Set(rows.map((b) => b.roomId).filter(Boolean))];
  const podIds = [...new Set(rows.map((b) => b.podId).filter(Boolean))];
  const roomRows = roomIds.length ? await db.select().from(rooms).where(inArray(rooms.id, roomIds)) : [];
  const podRows = podIds.length ? await db.select().from(pods).where(inArray(pods.id, podIds)) : [];
  const setIds = [...new Set(podRows.map((p) => p.podSetId).filter(Boolean))];
  const setRows = setIds.length ? await db.select().from(podSets).where(inArray(podSets.id, setIds)) : [];
  const partnerIds = [
    ...new Set([...roomRows.map((r) => r.partnerId), ...setRows.map((s) => s.partnerId), ...podRows.map((p) => p.partnerId)].filter(Boolean)),
  ];
  const partnerRows = partnerIds.length ? await db.select().from(partners).where(inArray(partners.id, partnerIds)) : [];

  const partnerOf = (id: string | undefined) => partnerRows.find((p) => p.id === id);

  return rows.map((b) => {
    let hotel: any = null;
    let unit: any = null;
    if (b.roomId) {
      const r = roomRows.find((x) => x.id === b.roomId);
      const p = partnerOf(r?.partnerId);
      unit = r ? { type: 'room', roomNumber: r.roomNumber, roomType: r.roomType, name: r.name } : null;
      hotel = p ? { id: p.id, name: p.businessName, city: p.city, address: p.address } : null;
    } else if (b.podId) {
      const pod = podRows.find((x) => x.id === b.podId);
      const s = setRows.find((x) => x.id === pod?.podSetId);
      const p = partnerOf(s?.partnerId || pod?.partnerId);
      unit = pod ? { type: 'pod', podNumber: pod.podNumber, position: pod.position, podType: pod.podType, maxOccupancy: pod.maxOccupancy, setNumber: s?.setNumber } : null;
      hotel = p ? { id: p.id, name: p.businessName, city: p.city, address: p.address } : null;
    }
    return { ...b, unit, hotel };
  });
}

console.log(`🛏️  Naploo Booking Service running at http://localhost:${app.server?.port}`);

export type App = typeof app;
