'use client';

import { formatSlotTime } from '@/lib/utils';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BedDouble, CalendarDays, CheckCircle2, ChevronRight, Clock, Flag, Headset,
  Loader2, MapPin, ReceiptText, ShieldCheck, Star, User, XCircle, CalendarCheck,
} from 'lucide-react';
import { useAuthStore, useAuthHydrated } from '@/store/auth';
import { listMyBookings, cancelBooking as apiCancelBooking } from '@/lib/naploo';
import type { Booking } from '@/store/bookings';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './bookings.module.css';

type Tab = 'upcoming' | 'past';

export default function MyBookingsPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const hydrated = useAuthHydrated();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('upcoming');

  const load = useCallback(() => {
    if (!user?.id) return;
    setLoading(true);
    listMyBookings(user.id)
      .then((list) => {
        setBookings(list);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user?.id]);

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      router.push('/login?next=/profile/bookings');
      return;
    }
    load();
  }, [hydrated, isAuthenticated, router, load]);

  async function handleCancel(id: string) {
    if (!confirm('Cancel this booking?')) return;
    const ok = await apiCancelBooking(id);
    if (ok) load();
    else alert('Could not cancel the booking. Please try again.');
  }

  const upcoming = bookings.filter((b) => b.status === 'confirmed' || b.status === 'pending');
  const past = bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled');
  const shown = tab === 'upcoming' ? upcoming : past;

  return (
    <div>
      <PageHero
        title="My bookings"
        subtitle="Manage your stays and bookings, all in one place."
        image="/pods/home/pod-inside.jpg"
      />

      <div className={ui.wrap}>
        <div className={s.layout}>
          <section aria-labelledby="snapshot">
            <h2 id="snapshot" className={ui.h2}>Your booking snapshot</h2>
            <p className={ui.lead}>A quick look at your stays.</p>
            <div className={s.snap}>
              <div className={s.stat}>
                <CalendarDays size={30} aria-hidden="true" />
                <div><strong>{loading ? '-' : upcoming.length}</strong><span>Upcoming stays</span></div>
              </div>
              <div className={s.stat}>
                <BedDouble size={30} aria-hidden="true" />
                <div><strong>{loading ? '-' : past.length}</strong><span>Past bookings</span></div>
              </div>
            </div>
          </section>

          <section aria-labelledby="stays">
            <h2 id="stays" className={ui.h2}>Your stays</h2>
            <div className={s.tabs} role="tablist" aria-label="Booking groups">
              <button
                type="button" role="tab" id="tab-upcoming" aria-selected={tab === 'upcoming'}
                aria-controls="stays-panel" className={s.tab} onClick={() => setTab('upcoming')}
              >
                Upcoming stays ({upcoming.length})
              </button>
              <button
                type="button" role="tab" id="tab-past" aria-selected={tab === 'past'}
                aria-controls="stays-panel" className={s.tab} onClick={() => setTab('past')}
              >
                Past and cancelled ({past.length})
              </button>
            </div>

            <div id="stays-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
              {loading ? (
                <div className={s.empty}>
                  <Loader2 className="animate-spin" size={26} style={{ margin: '0 auto 8px', color: '#004d3b' }} aria-hidden="true" />
                  <p style={{ margin: 0 }}>Loading your bookings…</p>
                </div>
              ) : bookings.length === 0 ? (
                <div className={s.empty}>
                  <strong>No bookings yet</strong>
                  <p style={{ margin: '0 0 16px' }}>Book your first sleeping pod or hotel room in seconds.</p>
                  <Link href="/search" className={ui.btn}>Find a stay</Link>
                </div>
              ) : shown.length === 0 ? (
                <div className={s.empty}>
                  <strong>{tab === 'upcoming' ? 'No upcoming stays' : 'No past bookings'}</strong>
                  <p style={{ margin: '0 0 16px' }}>
                    {tab === 'upcoming' ? 'Plan your next rest and book a pod.' : 'Completed and cancelled bookings will show up here.'}
                  </p>
                  {tab === 'upcoming' && <Link href="/search" className={ui.btn}>Find a stay</Link>}
                </div>
              ) : (
                <BookingList bookings={shown} onCancel={handleCancel} />
              )}
            </div>
          </section>

          <section aria-labelledby="glance">
            <div className={s.help}>
              <div>
                <h2 id="glance" className={ui.h2}>Booking status at a glance</h2>
                <p className={ui.lead}>How a typical stay moves along.</p>
                <ol className={s.status}>
                  {[
                    [CheckCircle2, 'Booked', 'Confirmed'],
                    [CalendarCheck, 'Check-in', 'On arrival'],
                    [BedDouble, 'Stay', 'Rest well'],
                    [Flag, 'Check-out', 'On departure'],
                    [Star, 'Review', 'After your stay'],
                  ].map(([Icon, label, sub]) => {
                    const I = Icon as typeof Star;
                    return (
                      <li key={label as string}>
                        <span className={s.dot}><I size={22} aria-hidden="true" /></span>
                        {label as string}
                        <small>{sub as string}</small>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div>
                <h2 className={ui.h2}>Manage your trip</h2>
                <p className={ui.lead}>Quick help for your booking.</p>
                <div className={s.links}>
                  <Link className={s.link} href="/refund">
                    <XCircle size={24} aria-hidden="true" />
                    <div><strong>Plans changed?</strong><span>Read the cancellation and refund policy.</span></div>
                    <ChevronRight size={18} aria-hidden="true" style={{ marginLeft: 'auto' }} />
                  </Link>
                  <Link className={s.link} href="/help">
                    <Headset size={24} aria-hidden="true" />
                    <div><strong>Booking help?</strong><span>Get quick assistance from our support team.</span></div>
                    <ChevronRight size={18} aria-hidden="true" style={{ marginLeft: 'auto' }} />
                  </Link>
                  <Link className={s.link} href="/safety">
                    <ShieldCheck size={24} aria-hidden="true" />
                    <div><strong>Safety and policies</strong><span>How we keep every stay safe.</span></div>
                    <ChevronRight size={18} aria-hidden="true" style={{ marginLeft: 'auto' }} />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <PortalCta />
    </div>
  );
}

function BookingList({ bookings, onCancel }: { bookings: Booking[]; onCancel: (id: string) => void }) {
  return (
    <div className={s.list}>
      {bookings.map((b) => (
        <article key={b.id} className={s.card}>
          <div className={s.img}>
            <Image src={b.itemImage} alt={b.itemName} fill sizes="(max-width: 700px) 100vw, 240px" style={{ objectFit: 'cover' }} />
          </div>
          <div className={s.body}>
            <div className={s.top}>
              <div style={{ minWidth: 0 }}>
                <span className={`${s.pill} ${s[b.status]}`}>{b.status.charAt(0).toUpperCase() + b.status.slice(1)}</span>
                <div className={s.prop} style={{ marginTop: 8 }}>{b.propertyName}</div>
                <h3 className={s.name}>{b.itemName}</h3>
                <div className={s.addr}><MapPin size={14} aria-hidden="true" /> {b.propertyAddress}</div>
              </div>
              <div className={s.price}>
                ₹{b.total.toLocaleString('en-IN')}
                <span className={s.code}>Booking ID: {b.bookingCode}</span>
              </div>
            </div>

            <div className={s.meta}>
              {b.kind === 'pod' ? (
                <>
                  <span><CalendarDays size={16} aria-hidden="true" />{formatSlotTime(b.startTime)}</span>
                  <span><Clock size={16} aria-hidden="true" />{b.durationHours} hr</span>
                </>
              ) : (
                <>
                  <span><CalendarDays size={16} aria-hidden="true" />{b.checkIn} → {b.checkOut}</span>
                  <span><BedDouble size={16} aria-hidden="true" />{b.nights} night{(b.nights || 0) > 1 ? 's' : ''}</span>
                </>
              )}
              <span><User size={16} aria-hidden="true" />{b.guests} guest{b.guests > 1 ? 's' : ''}</span>
            </div>

            {b.unlockCode && (
              <div className={s.meta} style={{ fontWeight: 600 }}>
                <span>Unlock code: <span style={{ letterSpacing: 3, fontVariantNumeric: 'tabular-nums' }}>{b.unlockCode}</span></span>
              </div>
            )}

            <div className={s.actions}>
              <Link href={`/booking/confirmation/${b.id}`} className={s.btnSm}>
                <ReceiptText size={16} aria-hidden="true" /> View receipt
              </Link>
              {(b.status === 'confirmed' || b.status === 'pending') && (
                <button type="button" onClick={() => onCancel(b.id)} className={`${s.btnSm} ${s.danger}`}>
                  <XCircle size={16} aria-hidden="true" /> Cancel booking
                </button>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
