'use client';

import { podSubtotal } from '@/lib/podPricing';
import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, Lock, ShieldCheck, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import type { BookingKind } from '@/store/bookings';
import type { Property } from '@/components/pods/PropertyCard';
import type { Room } from '@/data/rooms';
import type { Pod } from '@/components/pods/PodCard';
import styles from '../Booking.module.css';
import { getHotel, getQuote, createBooking, createGroupBooking, payForBooking, type Quote } from '@/lib/naploo';

export default function CheckoutClient() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, isAuthenticated } = useAuthStore();

  const kind = (sp.get('kind') as BookingKind) || 'pod';
  const propertyId = sp.get('propertyId') || '';
  const itemId = sp.get('itemId') || '';
  // Seat-map picks: one or several pod ids, with their labels and hourly rates
  const seatIds = (sp.get('seats') || '').split(',').filter(Boolean);
  const seatLabels = (sp.get('seatLabels') || '').split(',').filter(Boolean);
  const seatRates = (sp.get('seatRates') || '').split(',').map(Number);
  const seatCaps = (sp.get('seatCaps') || '').split(',').map(Number).filter((n) => n > 0);
  const seatTypes = (sp.get('seatTypes') || '').split(',').filter(Boolean);
  const seatMode = seatIds.length > 0;
  const isGroup = seatIds.length > 1;

  // Pod params
  const startDate = sp.get('startDate') || new Date().toISOString().slice(0, 10);
  const startTime = sp.get('startTime') || '14:00';
  const duration = Number(sp.get('duration') || 3);

  // Room params
  const checkIn = sp.get('checkIn') || new Date().toISOString().slice(0, 10);
  const checkOut = sp.get('checkOut') || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const rooms = Number(sp.get('rooms') || 1);
  // one guest per pod picked on the map
  const minGuests = Math.max(1, seatIds.length);
  const maxGuests = seatCaps.length === seatIds.length && seatCaps.length ? seatCaps.reduce((a, b) => a + b, 0) : Math.max(minGuests, 10);
  const [guests, setGuests] = useState(() => Math.min(Math.max(Number(sp.get('guests') || 1), minGuests), maxGuests));

  const nights = useMemo(() => {
    if (kind !== 'room') return 1;
    return Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000));
  }, [kind, checkIn, checkOut]);

  const checkInISO = useMemo(() => {
    if (kind === 'pod') return new Date(`${startDate}T${startTime}:00`).toISOString();
    return new Date(`${checkIn}T14:00:00`).toISOString();
  }, [kind, startDate, startTime, checkIn]);

  // Resolve property + item from the live API
  const [property, setProperty] = useState<Property | null>(null);
  const [podItem, setPodItem] = useState<Pod | null>(null);
  const [roomItem, setRoomItem] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getHotel(propertyId)
      .then((data) => {
        if (!active) return;
        if (data) {
          setProperty(data.property);
          if (kind === 'pod') setPodItem(data.pods.find((p) => p.id === itemId) || (seatMode ? ({ id: itemId, name: isGroup ? `${seatIds.length} pods` : `Pod ${seatLabels[0] || ''}`, image: data.property.images?.[0] || data.pods[0]?.image || '/images/naploo-lobby.webp', price: seatRates[0] || 0 } as any) : null));
          else setRoomItem(data.rooms.find((r) => r.id === itemId) || null);
        }
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [propertyId, itemId, kind]);

  // Coupon (client-side codes → discount amount; sent to backend for authoritative pricing)
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState('');

  // Authoritative price from backend quote
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);

  useEffect(() => {
    const ready = kind === 'pod' ? !!podItem : !!roomItem;
    if (!ready) return;
    let active = true;
    setQuoting(true);
    const quoteOne = (id: string, withCoupon: boolean) => getQuote({
      kind,
      itemId: id,
      checkInISO,
      hours: kind === 'pod' ? duration : undefined,
      nights: kind === 'room' ? nights : undefined,
      guestCount: guests,
      couponCode: withCoupon && discount > 0 ? coupon.trim().toUpperCase() : undefined,
    });
    (isGroup
      ? Promise.all(seatIds.map((id, i) => quoteOne(id, i === 0))).then((parts) => {
          if (parts.some((x) => !x)) return null;
          const sum = (k: 'subtotal' | 'discount' | 'gst' | 'total') => Math.round(parts.reduce((a, x) => a + (x as Quote)[k], 0) * 100) / 100;
          return { ...(parts[0] as Quote), subtotal: sum('subtotal'), discount: sum('discount'), gst: sum('gst'), total: sum('total') } as Quote;
        })
      : quoteOne(itemId, true)
    )
      .then((q) => {
        if (active) {
          setQuote(q);
          setQuoting(false);
        }
      })
      .catch(() => active && setQuoting(false));
    return () => {
      active = false;
    };
  }, [kind, itemId, checkInISO, duration, nights, guests, discount, podItem, roomItem]);

  const baseSubtotal = useMemo(() => {
    if (kind === 'pod') return podSubtotal(podItem?.price ?? 0, duration);
    return (roomItem?.pricePerNight ?? 0) * nights;
  }, [kind, podItem, roomItem, duration, nights]);

  function applyCoupon() {
    const c = coupon.trim().toUpperCase();
    if (!c) return;
    const base = quote?.subtotal ?? baseSubtotal;
    if (c === 'WELCOME10') {
      setDiscount(Math.round(base * 0.1));
      setCouponMsg('WELCOME10 applied — 10% off');
    } else if (c === 'NAPLOO50') {
      setDiscount(50);
      setCouponMsg('NAPLOO50 applied — ₹50 off');
    } else {
      setDiscount(0);
      setCouponMsg('Invalid coupon code');
    }
  }

  const subtotal = quote?.subtotal ?? baseSubtotal;
  const taxes = quote?.gst ?? Math.round(Math.max(0, subtotal - discount) * 0.12);
  const total = quote?.total ?? Math.max(0, subtotal - discount + taxes);

  // Guest form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [payMethod, setPayMethod] = useState<'razorpay' | 'upi' | 'cod'>('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      const full = [user.firstName, user.lastName].filter(Boolean).join(' ');
      setName(full || '');
      setPhone(user.phone || '');
      setEmail(user.email || '');
    }
  }, [user]);

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.state}>
          <Loader2 className={styles.spin} size={30} />
          <p>Preparing your booking…</p>
        </div>
      </main>
    );
  }

  if (!property || (!podItem && !roomItem)) {
    return (
      <main className={styles.page}>
        <div className={styles.state}>
          <p>Booking session is invalid.</p>
          <Link href="/search">Back to search</Link>
        </div>
      </main>
    );
  }

  const itemName = kind === 'pod' ? (seatMode && seatLabels.length ? `${seatLabels.length > 1 ? 'Pods' : 'Pod'} ${seatLabels.join(', ')}` : podItem!.name) : roomItem!.name;
  const itemImage = kind === 'pod' ? podItem!.image : roomItem!.image;

  async function handlePay() {
    setError('');
    if (!name.trim() || phone.trim().length < 10) {
      setError('Enter your full name and a valid phone number.');
      return;
    }
    if (!isAuthenticated || !user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      router.push(`/login?next=${next}`);
      return;
    }
    setSubmitting(true);

    const created = isGroup
      ? await createGroupBooking({
          podIds: seatIds,
          checkInISO,
          hours: duration,
          guestCount: guests,
          couponCode: discount > 0 ? coupon.trim().toUpperCase() : undefined,
        })
      : await createBooking({
      userId: user.id,
      kind,
      itemId,
      checkInISO,
      hours: kind === 'pod' ? duration : undefined,
      nights: kind === 'room' ? nights : undefined,
      guestCount: guests,
      couponCode: discount > 0 ? coupon.trim().toUpperCase() : undefined,
    });

    if ('error' in created) {
      setError(created.error);
      setSubmitting(false);
      return;
    }

    // Pay-at-property leaves the booking pending; head to confirmation.
    if (payMethod === 'cod') {
      router.push(`/booking/confirmation/${created.id}`);
      return;
    }

    const pay = await payForBooking(created.id, { name, email, contact: phone });
    if (!pay.paid) {
      setError(pay.error || 'Payment could not be completed. Please try again.');
      setSubmitting(false);
      return;
    }

    router.push(`/booking/confirmation/${created.id}`);
  }

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <button type="button" onClick={() => router.back()} className={styles.back}>
          <ChevronLeft size={20} /> Back
        </button>

        <h1 className={styles.h1}>Confirm and pay</h1>
        <p className={styles.lead}>
          You're one step away from your {kind === 'pod' ? 'pod' : 'room'} stay at {property.name}.
        </p>

        <div className={styles.layout}>
          <div className={styles.stack}>
            <section className={styles.card}>
              <h2>Guest details</h2>
              <div className={styles.fields}>
                <Input wide label="Full name" value={name} onChange={setName} placeholder="As per ID proof" />
                <Input label="Phone" value={phone} onChange={setPhone} placeholder="10-digit mobile" />
                <Input wide label="Email (optional)" value={email} onChange={setEmail} placeholder="you@example.com" />
                <label className={styles.label}>
                  <span>Guests</span>
                  <select className={styles.input} value={guests} onChange={(e) => setGuests(Number(e.target.value))} aria-label="Guests">
                    {Array.from({ length: Math.max(1, maxGuests - minGuests + 1) }, (_, i) => minGuests + i).map((n) => (
                      <option key={n} value={n}>{n} guest{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </label>
              </div>
              {error && <p className={styles.error} role="alert">{error}</p>}
            </section>

            <section className={styles.card}>
              <h2>Payment method</h2>
              <div className={styles.pays}>
                <PayOption
                  id="razorpay"
                  active={payMethod === 'razorpay'}
                  onSelect={() => setPayMethod('razorpay')}
                  title="Cashfree / Razorpay (UPI / Card / NetBanking)"
                  subtitle="Secure checkout through the active payment gateway"
                />
                <PayOption
                  id="upi"
                  active={payMethod === 'upi'}
                  onSelect={() => setPayMethod('upi')}
                  title="UPI"
                  subtitle="Pay using any UPI app"
                />
                <PayOption
                  id="cod"
                  active={payMethod === 'cod'}
                  onSelect={() => setPayMethod('cod')}
                  title="Pay at property"
                  subtitle="Reserve now, pay during check-in"
                />
              </div>
              <p className={styles.note}>
                <Lock size={16} /> Payments are encrypted. We never store your card details.
              </p>
            </section>

            <section className={styles.card}>
              <h2>Cancellation</h2>
              <p>Full refund if you cancel at least 2 hours before the start. 50% refund inside the last 2 hours. No refund once the start time has passed.</p>
            </section>
          </div>

          <aside className={styles.summary}>
            <div className={styles.item}>
              <div className={styles.thumb}>
                <Image src={itemImage} alt={itemName} fill className="object-cover" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className={styles.sm}>{property.name}</div>
                <strong>{itemName}</strong>
                <div className={styles.sm}>{property.city}</div>
              </div>
            </div>

            <div className={styles.rows}>
              {kind === 'pod' ? (
                <>
                  <Row label="Date" value={startDate} />
                  <Row label="Start time" value={startTime} />
                  <Row label="Duration" value={`${duration} hour${duration > 1 ? 's' : ''}`} />
                </>
              ) : (
                <>
                  <Row label="Check-in" value={checkIn} />
                  <Row label="Check-out" value={checkOut} />
                  <Row label="Nights" value={`${nights} night${nights > 1 ? 's' : ''}`} />
                </>
              )}
              <Row label="Guests" value={String(guests)} />
              {seatMode && seatTypes.length > 0 && <Row label="Pod type" value={[...new Set(seatTypes)].map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(', ')} />}
            </div>

            <div className={styles.coupon}>
              <div className={styles.couponRow}>
                <input
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value)}
                  placeholder="Coupon code"
                  aria-label="Coupon code"
                />
                <button type="button" onClick={applyCoupon} className={styles.apply}>
                  Apply
                </button>
              </div>
              {couponMsg && (
                <p className={styles.cmsg} style={{ color: discount > 0 ? '#1a6b3a' : '#b42318' }}>{couponMsg}</p>
              )}
            </div>

            <div className={styles.totals}>
              <Row label="Subtotal" value={`₹${inr(subtotal)}`} />
              {discount > 0 && (
                <Row label="Discount" value={`- ₹${inr(discount)}`} valueClass={styles.good} />
              )}
              <Row label="Taxes & GST" value={`₹${inr(taxes)}`} />
              <div className={styles.total}>
                <span>Total</span>
                <span>{quoting ? '…' : `₹${inr(total)}`}</span>
              </div>
            </div>

            <div className={styles.cta}>
              <button type="button" onClick={handlePay} disabled={submitting || quoting} className={styles.btn}>
                {submitting ? (
                  <>
                    <Loader2 size={20} className={styles.spin} /> Processing…
                  </>
                ) : payMethod === 'cod' ? (
                  <>
                    <ShieldCheck size={20} /> Reserve — pay ₹{inr(total)} at property
                  </>
                ) : (
                  <>
                    <ShieldCheck size={20} /> Pay ₹{inr(total)}
                  </>
                )}
              </button>
              <p className={styles.fine}>By clicking pay you agree to our Terms & Refund Policy.</p>
            </div>
          </aside>
        </div>

      <div className={styles.payBar}>
        <div className={styles.payBarTotal}>
          <small>{payMethod === 'cod' ? 'Pay at property' : 'Total'}</small>
          <strong>{quoting ? '…' : `₹${inr(total)}`}</strong>
        </div>
        <button type="button" onClick={handlePay} disabled={submitting || quoting} className={styles.btn}>
          {submitting ? (
            <>
              <Loader2 size={20} className={styles.spin} /> Processing…
            </>
          ) : (
            <>
              <ShieldCheck size={20} /> {payMethod === 'cod' ? 'Reserve' : 'Pay'}
            </>
          )}
        </button>
      </div>
      </div>
    </main>
  );
}

/** Rupees with two decimals only when the amount has paise (₹247.50, not ₹247.5). */
function inr(n: number) {
  return n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  disabled,
  wide,
}: {
  wide?: boolean;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`${styles.label} ${wide ? styles.wideField : ''}`}>
      <span>{label}</span>
      <input
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={styles.input}
      />
    </label>
  );
}

function PayOption({
  id,
  active,
  onSelect,
  title,
  subtitle,
}: {
  id: string;
  active: boolean;
  onSelect: () => void;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      id={`pay-${id}`}
      onClick={onSelect}
      className={`${styles.pay} ${active ? styles.payOn : ''}`}
      aria-pressed={active}
    >
      <span className={styles.dot}>{active && <i />}</span>
      <span style={{ flex: 1 }}>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
    </button>
  );
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className={styles.r}>
      <span>{label}</span>
      <span className={valueClass || ''}>{value}</span>
    </div>
  );
}
