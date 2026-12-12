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
import { listMyBookings, getCancellationQuote, cancelBookingWithResult, getBookingReview, submitReview, getBookingInvoiceHtml, type CancellationQuote } from '@/lib/naploo';
import type { Booking } from '@/store/bookings';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './bookings.module.css';

type Tab = 'upcoming' | 'past';

async function onInvoice (id: string) {
  const w = window.open('', '_blank');
  const r = await getBookingInvoiceHtml(id);
  if (!r.html) { w?.close(); window.alert(r.error); return; }
  if (w) { w.document.open(); w.document.write(r.html); w.document.close(); }
};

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

  // Cancel flow: show what would be refunded, then confirm
  const [cancelFor, setCancelFor] = useState<{ booking: Booking; quote: CancellationQuote | null } | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Review flow for completed stays
  const [reviewFor, setReviewFor] = useState<Booking | null>(null);
  const [stars, setStars] = useState(0);
  const [rTitle, setRTitle] = useState('');
  const [rBody, setRBody] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    bookings.filter((b) => b.status === 'completed' && reviewed[b.id] === undefined).forEach((b) => {
      getBookingReview(b.id).then((r) => r && setReviewed((m) => ({ ...m, [b.id]: !r.canReview })));
    });
  }, [bookings, reviewed]);

  async function sendReview() {
    if (!reviewFor || stars < 1) return;
    setReviewBusy(true);
    const r = await submitReview(reviewFor.id, { rating: stars, title: rTitle, body: rBody });
    setReviewBusy(false);
    if (r.ok) {
      setReviewed((m) => ({ ...m, [reviewFor.id]: true }));
      setReviewFor(null); setStars(0); setRTitle(''); setRBody('');
      setNotice({ ok: true, text: 'Thank you. Your review is now on the property page.' });
    } else {
      setNotice({ ok: false, text: r.error || 'Could not save your review' });
    }
  }

  async function handleCancel(id: string) {
    const booking = bookings.find((b) => b.id === id);
    if (!booking) return;
    setNotice(null);
    setCancelFor({ booking, quote: await getCancellationQuote(id) });
  }

  async function confirmCancel() {
    if (!cancelFor) return;
    setCancelBusy(true);
    const r = await cancelBookingWithResult(cancelFor.booking.id);
    setCancelBusy(false);
    setCancelFor(null);
    if (r.ok) {
      setNotice({ ok: true, text: r.refundDelayed ? `Booking cancelled. Your refund of ₹${r.refundDelayed.toLocaleString('en-IN')} is delayed on our side and will be retried automatically. If it has not reached you in 3 days, raise a ticket.` : r.refundAmount ? `Booking cancelled. A refund of ₹${r.refundAmount.toLocaleString('en-IN')} is on its way to your original payment method.` : 'Booking cancelled.' });
      load();
    } else {
      setNotice({ ok: false, text: r.error || 'Could not cancel the booking. Please try again.' });
    }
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

      {notice && (
        <div className={ui.wrap}>
          <p role="status" style={{ margin: '16px 0 0', padding: '12px 16px', borderRadius: 12, fontSize: 16, background: notice.ok ? '#e9f1ea' : '#fdecec', color: notice.ok ? '#17301f' : '#8a1c1c' }}>{notice.text}</p>
        </div>
      )}

      {cancelFor && (
        <div role="dialog" aria-modal="true" aria-label="Cancel booking" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }} onClick={() => !cancelBusy && setCancelFor(null)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 24, maxWidth: 440, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontSize: 20 }}>Cancel this booking?</h3>
            <p style={{ margin: '8px 0 0', fontSize: 16 }}>{cancelFor.booking.itemName} at {cancelFor.booking.propertyName}, booking ID {cancelFor.booking.bookingCode}.</p>
            <p style={{ margin: '12px 0 0', fontSize: 16, lineHeight: 1.5 }}>
              {!cancelFor.quote
                ? 'We could not check the refund right now. You can still cancel.'
                : !cancelFor.quote.paidOnline
                  ? 'You have not paid online for this booking, so nothing will be refunded or charged.'
                  : cancelFor.quote.refundAmount === cancelFor.quote.total
                    ? `You get a full refund of ₹${(cancelFor.quote.refundAmount || 0).toLocaleString('en-IN')}.`
                    : cancelFor.quote.refundAmount
                      ? `Your slot starts soon, so you get a 50% refund of ₹${cancelFor.quote.refundAmount.toLocaleString('en-IN')}.`
                      : 'Your slot has already started, so this booking is not refundable.'}
            </p>
            <p style={{ margin: '8px 0 0', fontSize: 14, color: '#5b6b60' }}>Full refund if you cancel at least 2 hours before the start, 50% inside the last 2 hours.</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
              <button type="button" className={s.btnSm} onClick={() => setCancelFor(null)} disabled={cancelBusy}>Keep booking</button>
              <button type="button" className={`${s.btnSm} ${s.danger}`} onClick={confirmCancel} disabled={cancelBusy}>{cancelBusy ? 'Cancelling' : 'Cancel booking'}</button>
            </div>
          </div>
        </div>
      )}

      {reviewFor && (
        <div role="dialog" aria-modal="true" aria-label="Rate your stay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }} onClick={() => !reviewBusy && setReviewFor(null)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 24, maxWidth: 460, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontSize: 20 }}>How was your stay?</h3>
            <p style={{ margin: '6px 0 0', fontSize: 16 }}>{reviewFor.propertyName}</p>
            <div role="radiogroup" aria-label="Rating" style={{ display: 'flex', gap: 6, margin: '14px 0' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)} style={{ fontSize: 32, lineHeight: 1, background: 'none', border: 0, cursor: 'pointer', color: n <= stars ? '#9a6b00' : '#c9d3c9', minWidth: 44, minHeight: 44 }}>★</button>
              ))}
            </div>
            <input value={rTitle} onChange={(e) => setRTitle(e.target.value)} maxLength={120} placeholder="Headline (optional)" style={{ width: '100%', border: '1px solid #cfd8cf', borderRadius: 10, padding: '10px 12px', fontSize: 16, minHeight: 44 }} />
            <textarea value={rBody} onChange={(e) => setRBody(e.target.value)} maxLength={1500} rows={4} placeholder="What went well, what could be better? (optional)" style={{ width: '100%', border: '1px solid #cfd8cf', borderRadius: 10, padding: '10px 12px', fontSize: 16, marginTop: 10 }} />
            <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
              <button type="button" className={s.btnSm} onClick={() => setReviewFor(null)} disabled={reviewBusy}>Not now</button>
              <button type="button" className={s.btnSm} onClick={sendReview} disabled={reviewBusy || stars < 1}>{reviewBusy ? 'Saving' : 'Post review'}</button>
            </div>
          </div>
        </div>
      )}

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
                <BookingList bookings={shown} onCancel={handleCancel} onReview={(b) => { setStars(0); setReviewFor(b); }} reviewed={reviewed} />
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

function BookingList({ bookings, onCancel, onReview, reviewed }: { bookings: Booking[]; onCancel: (id: string) => void; onReview: (b: Booking) => void; reviewed: Record<string, boolean> }) {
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
              {(b.status === 'confirmed' || b.status === 'completed') && (
                <button type="button" onClick={() => onInvoice(b.id)} className={s.btnSm}>
                  <ReceiptText size={16} aria-hidden="true" /> Download invoice
                </button>
              )}
              {b.status === 'completed' && reviewed[b.id] === false && (
                <button type="button" onClick={() => onReview(b)} className={s.btnSm}>Rate your stay</button>
              )}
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
