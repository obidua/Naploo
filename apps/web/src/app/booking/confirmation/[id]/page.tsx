'use client';

import { formatSlotTime } from '@/lib/utils';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2, XCircle, MapPin, Calendar, Clock, Copy, Download, Loader2 } from 'lucide-react';
import { getBooking } from '@/lib/naploo';
import type { Booking } from '@/store/bookings';
import styles from '../../Booking.module.css';

export default function ConfirmationPage({ params }: { params: { id: string } }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    getBooking(params.id)
      .then((b) => {
        if (active) {
          setBooking(b);
          setLoading(false);
        }
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.state}>
          <Loader2 className={styles.spin} size={30} />
          <p>Loading your booking…</p>
        </div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className={styles.page}>
        <div className={styles.state}>
          <p>Booking not found.</p>
          <Link href="/profile/bookings">See my bookings</Link>
        </div>
      </main>
    );
  }

  const isPending = booking.status === 'pending';
  const isCancelled = booking.status === 'cancelled';

  return (
    <main className={styles.page}>
      <div className={`${styles.wrap} ${styles.narrow}`}>
        <div
          className={`${styles.banner} ${isPending ? styles.bannerPending : ''}`}
          style={isCancelled ? { background: '#fdecea', borderColor: '#f3b8b2', color: '#7a1f17' } : undefined}
        >
          {isCancelled ? <XCircle size={40} /> : <CheckCircle2 size={40} />}
          <div>
            <h1>{isCancelled ? 'Booking cancelled' : isPending ? 'Booking reserved' : 'Booking confirmed'}</h1>
            <p>
              {isCancelled
                ? 'This booking was cancelled. See My bookings for refund details.'
                : isPending
                ? 'Your stay is reserved. Pay at the property to confirm.'
                : 'A confirmation has been sent to your registered contact.'}
            </p>
          </div>
        </div>

        <div className={styles.card} style={{ padding: 0, overflow: 'hidden' }}>
          <div className={styles.codeRow}>
            <div>
              <div className={styles.codeLabel}>Booking code</div>
              <div className={styles.code}>{booking.bookingCode}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(booking.bookingCode);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className={`${styles.btn} ${styles.btnOutline}`}
              style={{ width: 'auto' }}
            >
              <Copy size={18} /> {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>

          <div className={`${styles.sect} ${styles.prop}`}>
            <div className={styles.thumb}>
              <Image src={booking.itemImage} alt={booking.itemName} fill className="object-cover" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className={styles.codeLabel}>{booking.propertyName}</div>
              <strong style={{ fontSize: 19, color: '#17301f' }}>{booking.itemName}</strong>
              <div className={styles.codeLabel} style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
                <MapPin size={16} /> {booking.propertyAddress}
              </div>
            </div>
          </div>

          <div className={`${styles.sect} ${styles.facts}`}>
            {booking.kind === 'pod' ? (
              <>
                <Field icon={<Calendar size={20} />} label="Date and time">
                  {formatSlotTime(booking.startTime)}
                </Field>
                <Field icon={<Clock size={20} />} label="Duration">
                  {booking.durationHours} hour{(booking.durationHours || 0) > 1 ? 's' : ''}
                </Field>
              </>
            ) : (
              <>
                <Field icon={<Calendar size={20} />} label="Check-in">
                  {booking.checkIn}
                </Field>
                <Field icon={<Calendar size={20} />} label="Check-out">
                  {booking.checkOut}
                </Field>
                <Field icon={<Calendar size={20} />} label="Nights">
                  {booking.nights}
                </Field>
              </>
            )}
            <Field icon={<Calendar size={20} />} label="Guests">
              {booking.guests}
            </Field>
          </div>

          <div className={styles.sect}>
            <div className={styles.rows} style={{ padding: 0 }}>
              <Row label="Subtotal" value={`₹${booking.subtotal.toLocaleString('en-IN')}`} />
              <Row label="Taxes & GST" value={`₹${booking.taxes.toLocaleString('en-IN')}`} />
            </div>
            <div className={styles.total}>
              <span>{isCancelled ? 'Booking total' : isPending ? 'Amount due' : 'Total paid'}</span>
              <span>₹{booking.total.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        <div className={styles.actions}>
          <Link href="/profile/bookings" className={styles.btn}>
            View my bookings
          </Link>
          <button type="button" onClick={() => window.print()} className={`${styles.btn} ${styles.btnOutline}`}>
            <Download size={18} /> Save receipt
          </button>
        </div>

        <div className={styles.info} style={isCancelled ? { display: 'none' } : undefined}>
          {booking.kind === 'pod' ? (
            booking.unlockCode ? (
              <div>
                <p style={{ margin: 0 }}>Your pod unlock code is ready. Show it at the desk or enter it at the pod.</p>
                <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: 6, margin: '10px 0 4px', fontVariantNumeric: 'tabular-nums' }}>{booking.unlockCode}</div>
                <p style={{ margin: 0, fontSize: 14 }}>Valid until your slot ends. Please carry a valid government ID.</p>
              </div>
            ) : booking.unlockOpensAt ? (
              <p style={{ margin: 0 }}>
                Your unlock code appears here at {new Date(booking.unlockOpensAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}, 30 minutes before your slot. Please carry a valid government ID.
              </p>
            ) : isPending ? (
              <p style={{ margin: 0 }}>Complete payment, or pay at the desk, to get your unlock code 30 minutes before your slot. Please carry a valid government ID.</p>
            ) : (
              <p style={{ margin: 0 }}>Please carry a valid government ID.</p>
            )
          ) : (
            <p style={{ margin: 0 }}>Check-in counter opens at 12:00 PM. Please carry a valid government ID at check-in.</p>
          )}
        </div>
      </div>
    </main>
  );
}

function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className={styles.fact}>
      {icon}
      <div>
        <b>{label}</b>
        <div>{children}</div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.r}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
