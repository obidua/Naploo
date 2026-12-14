import { create } from 'zustand';
import type { Booking, Room, Payout, DashboardStats } from '@/types';
import { pmsApi, partnerApi, type GuestIdInput } from '@/services/api';

const num = (v: unknown) => Number(v) || 0;

function errText(e: unknown, fallback: string) {
  return e instanceof Error && e.message ? e.message : fallback;
}

// Server booking (pms /bookings) -> the shape the screens use
function mapBooking(b: any): Booking {
  const parts = String(b.guestName || 'Guest').split(' ');
  return {
    id: b.id,
    bookingNumber: b.bookingNumber,
    userId: b.userId,
    bookingType: b.bookingType,
    podId: b.podId ?? null,
    roomId: b.roomId ?? null,
    guestCount: b.guestCount || 1,
    guestNames: null,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    actualCheckIn: b.actualCheckIn ?? null,
    actualCheckOut: b.actualCheckOut ?? null,
    hours: b.hours ?? null,
    nights: b.nights ?? null,
    baseRate: num(b.baseRate),
    subtotal: num(b.subtotal),
    extraCharges: num(b.extraCharges),
    discount: num(b.discount),
    gst: num(b.gst),
    total: num(b.total),
    ownerShare: num(b.ownerShare),
    naplooShare: num(b.naplooShare),
    partnerCommission: num(b.partnerCommission),
    couponCode: b.couponCode ?? null,
    status: b.status,
    cancelledAt: b.cancelledAt ?? null,
    cancelReason: b.cancelReason ?? null,
    specialRequests: b.specialRequests ?? null,
    createdAt: b.createdAt,
    guest: { firstName: parts[0] || 'Guest', lastName: parts.slice(1).join(' '), phone: b.guestPhone || '' },
    unitLabel: b.unitLabel ?? null,
  } as Booking;
}

// ─── Bookings ───
type BookingFilter = 'all' | 'today' | 'upcoming' | 'checked_in' | 'completed';

interface PartnerBookingsState {
  bookings: Booking[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  getFiltered: (filter: BookingFilter) => Booking[];
  getBooking: (id: string) => Booking | undefined;
  checkIn: (id: string, guestId?: GuestIdInput) => Promise<void>;
  checkOut: (id: string) => Promise<void>;
}

export const usePartnerBookingsStore = create<PartnerBookingsState>((set, get) => ({
  bookings: [],
  loading: false,
  loaded: false,
  error: null,

  load: async () => {
    set({ loading: true });
    try {
      const res = await pmsApi.bookings();
      set({ bookings: (res.bookings || []).map(mapBooking), loaded: true, error: null, loading: false });
    } catch (e) {
      set({ error: errText(e, 'Could not load bookings'), loading: false });
    }
  },

  getFiltered: (filter) => {
    const all = get().bookings;
    const today = new Date().toDateString();
    switch (filter) {
      case 'today':
        return all.filter((b) => new Date(b.checkIn).toDateString() === today);
      case 'upcoming':
        return all.filter((b) => ['confirmed', 'pending'].includes(b.status) && new Date(b.checkIn) > new Date());
      case 'checked_in':
        return all.filter((b) => b.status === 'checked_in');
      case 'completed':
        return all.filter((b) => ['checked_out', 'cancelled', 'no_show'].includes(b.status));
      default:
        return all;
    }
  },

  getBooking: (id) => get().bookings.find((b) => b.id === id),

  // These throw on failure so the screen can show the server's message (for example "Record the guest's ID").
  checkIn: async (id, guestId) => {
    await pmsApi.checkIn(id, guestId);
    await get().load();
  },
  checkOut: async (id) => {
    await pmsApi.checkOut(id);
    await get().load();
  },
}));

// Every pod of the property: the ones inside pod sets plus standalone pods, each counted once. Inactive pods are not counted.
export function allPodsOf(h: { podSets?: any[]; standalonePods?: any[] }): any[] {
  const seen = new Set<string>();
  const out: any[] = [];
  const add = (p: any) => { if (p && !seen.has(p.id)) { seen.add(p.id); out.push(p); } };
  (h.podSets || []).forEach((s) => (s.pods || []).forEach(add));
  (h.standalonePods || []).forEach(add);
  return out;
}
const countPods = (h: any) => allPodsOf(h).filter((p) => p.status !== 'inactive').length;

// ─── Property: rooms, pods, rating (from the hotel record) ───
interface HotelInfo { id: string; rating: number; totalReviews: number; podSetCount: number; podCount: number }

interface RoomsState {
  rooms: Room[];
  hotel: HotelInfo | null;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  getRoom: (id: string) => Room | undefined;
  addRoom: (room: Partial<Room> & { roomNumber: string; name: string; dailyRate: number }) => Promise<void>;
  toggleStatus: (id: string) => Promise<void>;
}

export const useRoomsStore = create<RoomsState>((set, get) => ({
  rooms: [],
  hotel: null,
  loading: false,
  loaded: false,
  error: null,

  load: async () => {
    set({ loading: true });
    try {
      const h = await partnerApi.getMyHotel();
      set({
        rooms: h.rooms.map((r: any) => ({
          ...r,
          partnerId: h.id,
          areaSqFt: r.areaSqFt ?? null,
          weeklyRate: r.weeklyRate ?? null,
          images: [],
          description: null,
          checkInTime: '14:00',
          checkOutTime: '11:00',
        })) as Room[],
        hotel: {
          id: h.id,
          rating: h.rating,
          totalReviews: h.totalReviews,
          podSetCount: h.podSets.length,
          podCount: countPods(h),
        },
        loaded: true,
        error: null,
        loading: false,
      });
    } catch (e) {
      set({ error: errText(e, 'Could not load your property'), loading: false });
    }
  },

  getRoom: (id) => get().rooms.find((r) => r.id === id),

  addRoom: async (room) => {
    const hotelId = get().hotel?.id;
    if (!hotelId) throw new Error('Your property is not loaded yet. Pull to refresh and try again.');
    await partnerApi.createRoom(hotelId, {
      roomNumber: room.roomNumber,
      name: room.name,
      roomType: room.roomType,
      floor: room.floor,
      maxGuests: room.maxGuests,
      bedType: room.bedType,
      dailyRate: room.dailyRate,
      description: room.description || undefined,
    });
    await get().load();
  },

  toggleStatus: async (id) => {
    const room = get().rooms.find((r) => r.id === id);
    if (!room) return;
    await partnerApi.updateRoom(id, { status: room.status === 'available' ? 'maintenance' : 'available' });
    await get().load();
  },
}));

// ─── Payouts ───
// Payout history is not tracked yet, so nothing is shown here instead of made-up figures.
export const usePayoutsStore = create<{
  payouts: Payout[];
  state: 'idle' | 'loading' | 'ready' | 'error' | 'ownerOnly';
  bank: { holderName: string; bankName: string; ifsc: string; accountMasked: string; verified: boolean } | null;
  load: () => Promise<void>;
}>((set) => ({
  payouts: [],
  state: 'idle',
  bank: null,
  load: async () => {
    set({ state: 'loading' });
    try {
      const rows = await partnerApi.getSettlements();
      const bank = await partnerApi.getBankAccount().then((r) => r.account).catch(() => null);
      set({
        payouts: rows.map((r) => ({ ...r, userId: '', payoutType: 'partner' as const, createdAt: r.processedAt ?? r.periodEnd })) as Payout[],
        bank,
        state: 'ready',
      });
    } catch (e: any) {
      // Only the property owner can see settlements; staff get a 403
      set({ state: /owner/i.test(String(e?.message)) ? 'ownerOnly' : 'error' });
    }
  },
}));

// ─── Dashboard stats (computed from real bookings and rooms) ───
export function getDashboardStats(): DashboardStats {
  const bookings = usePartnerBookingsStore.getState().bookings;
  const { rooms, hotel } = useRoomsStore.getState();
  const today = new Date().toDateString();

  const todayBookings = bookings.filter((b) => new Date(b.checkIn).toDateString() === today);
  const activeBookings = bookings.filter((b) => ['confirmed', 'checked_in'].includes(b.status));
  const earned = bookings.filter((b) => b.status === 'checked_out');
  const totalRevenue = earned.reduce((s, b) => s + b.ownerShare, 0);
  const now = new Date();
  const monthRevenue = earned
    .filter((b) => { const d = new Date(b.checkOut); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
    .reduce((s, b) => s + b.ownerShare, 0);
  const totalUnits = rooms.length + (hotel?.podCount || 0);
  const inHouse = bookings.filter((b) => b.status === 'checked_in').length;

  return {
    totalBookings: bookings.length,
    activeBookings: activeBookings.length,
    todayCheckIns: todayBookings.filter((b) => ['confirmed', 'pending'].includes(b.status)).length,
    todayCheckOuts: todayBookings.filter((b) => b.status === 'checked_in').length,
    totalRevenue,
    monthRevenue,
    occupancyRate: totalUnits > 0 ? Math.min(100, Math.round((inHouse / totalUnits) * 100)) : 0,
    totalRooms: rooms.length,
    totalPods: hotel?.podCount || 0,
    pendingPayouts: 0,
    rating: hotel?.rating || 0,
    totalReviews: hotel?.totalReviews || 0,
  };
}

// ─── Earnings helpers (completed stays only) ───
export function getEarningsData(period: 'week' | 'month' | 'year') {
  const bookings = usePartnerBookingsStore.getState().bookings.filter((b) => b.status === 'checked_out');
  const now = new Date();
  let filtered: Booking[];

  switch (period) {
    case 'week': {
      const weekAgo = new Date(now.getTime() - 7 * 86400000);
      filtered = bookings.filter((b) => new Date(b.checkOut) >= weekAgo);
      break;
    }
    case 'year': {
      filtered = bookings.filter((b) => new Date(b.checkOut).getFullYear() === now.getFullYear());
      break;
    }
    default: {
      filtered = bookings.filter((b) => { const d = new Date(b.checkOut); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
    }
  }

  const totalEarned = filtered.reduce((s, b) => s + b.ownerShare, 0);
  const avgBookingValue = filtered.length > 0 ? Math.round(totalEarned / filtered.length) : 0;
  const naplooEarned = filtered.reduce((s, b) => s + b.naplooShare, 0);
  return { totalEarned, naplooEarned, avgBookingValue, bookingCount: filtered.length };
}
