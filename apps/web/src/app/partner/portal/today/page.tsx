'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Loader2, LogIn, LogOut, Bed, IndianRupee, AlertCircle, Plus,
  Clock, User, ArrowRight, RefreshCw,
} from 'lucide-react';
import PortalShell, { ErrorBanner } from '../_lib/PortalShell';
import { pmsApi, formatMoney, type TodaySummary } from '../_lib/pms-api';
import { cn } from '@/lib/utils';
import { StatusPill } from '../_lib/ui';
import GuestIdFields, { guestIdProblem } from '../_lib/GuestIdFields';

export default function TodayPage() {
  return (
    <PortalShell>
      <Body />
    </PortalShell>
  );
}

function Body() {
  const [data, setData] = useState<{
    summary: TodaySummary;
    arrivalsToday: any[];
    departuresToday: any[];
    inHouse: any[];
    openFolios: any[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [unlockNo, setUnlockNo] = useState('');
  const [unlockCode, setUnlockCode] = useState('');
  const [unlockMsg, setUnlockMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[] | null>(null);
  const [idFor, setIdFor] = useState<string | null>(null);
  const [idForm, setIdForm] = useState({ idType: '', idLast4: '', nameOnId: '' });
  const [idError, setIdError] = useState('');

  async function runSearch(q: string) {
    if (q.trim().length < 3) { setResults(null); return; }
    const r = await pmsApi.lookupBooking(q.trim());
    setResults(r.data?.bookings || []);
  }

  async function load() {
    setLoading(true);
    const res = await pmsApi.today();
    setLoading(false);
    if (!res.data) {
      setError(res.error || 'Failed to load today');
      return;
    }
    setData({
      summary: res.data.summary,
      arrivalsToday: res.data.arrivalsToday || [],
      departuresToday: res.data.departuresToday || [],
      inHouse: res.data.inHouse || [],
      openFolios: res.data.openFolios || [],
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function verifyUnlock() {
    setUnlockMsg(null);
    const r = await pmsApi.verifyUnlock(unlockNo.trim(), unlockCode.trim());
    if (r.error || !r.data) { setUnlockMsg({ ok: false, text: r.error || 'Could not verify the code' }); return; }
    const who = r.data.booking ? ` for ${r.data.booking.guestName || 'guest'} (${r.data.booking.unitLabel || 'pod'})` : '';
    setUnlockMsg({ ok: r.data.valid, text: r.data.valid ? `Code is valid${who}` : r.data.message });
  }

  async function quickCheckIn(bookingId: string) {
    setBusy(bookingId);
    setActionError('');
    const r = await pmsApi.checkIn(bookingId);
    if (r.error && /ID before check-in/i.test(r.error)) {
      setIdForm({ idType: '', idLast4: '', nameOnId: '' });
      setIdError('');
      setIdFor(bookingId);
      setBusy(null);
      return;
    }
    if (r.error) setActionError(r.error);
    setBusy(null);
    await load();
    if (query.trim().length >= 3) runSearch(query);
  }
  async function submitId() {
    if (!idFor) return;
    const problem = guestIdProblem(idForm);
    if (problem) { setIdError(problem); return; }
    setBusy(idFor);
    const r = await pmsApi.checkIn(idFor, idForm);
    setBusy(null);
    if (r.error) { setIdError(r.error); return; }
    setIdFor(null);
    await load();
    if (query.trim().length >= 3) runSearch(query);
  }
  async function quickCheckOut(bookingId: string) {
    setBusy(bookingId);
    setActionError('');
    const r = await pmsApi.checkOut(bookingId);
    if (r.error) setActionError(r.error);
    setBusy(null);
    await load();
    if (query.trim().length >= 3) runSearch(query);
  }

  if (loading && !data) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary-600 mx-auto" />
      </div>
    );
  }
  if (error || !data) return <ErrorBanner message={error || 'No data'} />;

  const { summary, arrivalsToday, departuresToday, inHouse, openFolios } = data;

  return (
    <div className="space-y-4">
      {idFor && (
        <div role="dialog" aria-modal="true" aria-label="Record guest ID" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => busy !== idFor && setIdFor(null)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold">Record guest ID</h2>
            <p className="text-sm text-slate-500 mt-1 mb-4">Required before check-in.</p>
            <GuestIdFields value={idForm} onChange={setIdForm} />
            {idError && <p className="text-sm text-red-600 mt-3" role="alert">{idError}</p>}
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" className="px-4 py-2 text-sm rounded-lg border border-gray-300" onClick={() => setIdFor(null)} disabled={busy === idFor}>Cancel</button>
              <button type="button" className="px-4 py-2 text-sm rounded-lg bg-primary-600 text-white" onClick={submitId} disabled={busy === idFor}>{busy === idFor ? 'Checking in' : 'Save and check in'}</button>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] leading-tight">Today</h1>
          <p className="text-[15px] text-slate-500 mt-1">Front-desk hub for arrivals, departures, in-house guests, and dues.</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/partner/portal/walk-in"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-600 to-teal-600 text-white text-[15px] font-semibold"
          >
            <Plus className="w-4 h-4" /> Walk-in
          </Link>
          <button
            onClick={load}
            className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-[15px] text-slate-700"
            aria-label="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {actionError && <ErrorBanner message={actionError} />}

      {/* Verify a guest's unlock code */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4">
        <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">Check a guest's unlock code</label>
        <div className="flex flex-wrap gap-2">
          <input value={unlockNo} onChange={(e) => setUnlockNo(e.target.value)} placeholder="Booking ID" className="flex-1 min-w-[160px] border border-gray-300 rounded-xl px-3 py-2.5 min-h-[44px] text-[15px]" />
          <input value={unlockCode} onChange={(e) => setUnlockCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6 digit code" inputMode="numeric" className="w-36 border border-gray-300 rounded-xl px-3 py-2.5 min-h-[44px] text-[15px]" />
          <button onClick={verifyUnlock} disabled={unlockNo.trim().length < 6 || unlockCode.length !== 6} className="px-4 py-2.5 min-h-[44px] rounded-xl bg-primary-600 text-white text-[15px] font-semibold disabled:opacity-50">Verify</button>
        </div>
        {unlockMsg && <p className={cn('text-[14px] mt-2', unlockMsg.ok ? 'text-emerald-700' : 'text-red-700')}>{unlockMsg.text}</p>}
      </section>

      {/* Find a booking */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4">
        <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">Guest at the desk? Find their booking</label>
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); runSearch(e.target.value); }}
          placeholder="Booking ID, phone number or guest name"
          className="w-full border border-gray-300 rounded-xl px-3 py-2.5 min-h-[44px] text-[15px]"
        />
        {results && (
          results.length === 0 ? (
            <p className="text-[14px] text-slate-500 mt-3">No booking matches. Check the ID or phone number, or create a walk-in.</p>
          ) : (
            <div className="mt-3 border border-gray-100 rounded-xl overflow-hidden">
              <BookingRows
                bookings={results}
                busy={busy}
                actions={(b) => (
                  b.status === 'checked_in'
                    ? { label: 'Check out', run: () => quickCheckOut(b.id) }
                    : ['pending', 'confirmed'].includes(b.status)
                      ? { label: 'Check in', run: () => quickCheckIn(b.id) }
                      : null
                )}
              />
            </div>
          )
        )}
      </section>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Kpi label="Arrivals today" value={String(summary.arrivalsToday)} icon={<LogIn className="w-5 h-5" />} color="from-blue-500 to-cyan-500" />
        <Kpi label="Departures today" value={String(summary.departuresToday)} icon={<LogOut className="w-5 h-5" />} color="from-amber-500 to-orange-500" />
        <Kpi label="In-house" value={String(summary.inHouse)} icon={<Bed className="w-5 h-5" />} color="from-emerald-500 to-teal-500" />
        <Kpi label="Open folios" value={String(summary.openFolios)} icon={<AlertCircle className="w-5 h-5" />} color="from-teal-500 to-teal-500" />
        <Kpi label="Outstanding dues" value={formatMoney(summary.totalDues)} icon={<IndianRupee className="w-5 h-5" />} color="from-red-500 to-amber-500" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <BookingsList
          title="Arrivals today"
          empty="No arrivals scheduled for today."
          bookings={arrivalsToday}
          actionLabel="Check in"
          action={(b) => quickCheckIn(b.id)}
          actionDisabled={(b) => b.status === 'checked_in' || b.status === 'checked_out'}
          busy={busy}
        />
        <BookingsList
          title="Departures today"
          empty="No departures scheduled for today."
          bookings={departuresToday}
          actionLabel="Check out"
          action={(b) => quickCheckOut(b.id)}
          actionDisabled={(b) => b.status === 'checked_out'}
          busy={busy}
        />
      </div>

      <BookingsList
        title="In-house guests"
        empty="No guests currently checked-in."
        bookings={inHouse}
        actionLabel="Check out"
        action={(b) => quickCheckOut(b.id)}
        actionDisabled={(b) => b.status === 'checked_out'}
        busy={busy}
      />

      {/* Open folios */}
      <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Open folios with balance</h2>
          <span className="text-[13px] text-slate-500">{openFolios.length} open</span>
        </div>
        {openFolios.length === 0 ? (
          <p className="px-5 py-8 text-center text-[15px] text-slate-500">All folios closed — nothing pending.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {openFolios.map((f: any) => (
              <li key={f.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-mono text-slate-800">Folio {f.id.slice(0, 8)}…</div>
                  <div className="text-[13px] text-slate-500">
                    Opened {new Date(f.openedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm">
                    Balance <span className={cn('font-bold', Number(f.balance) > 0 ? 'text-red-600' : 'text-emerald-700')}>
                      {formatMoney(f.balance)}
                    </span>
                  </div>
                  <Link
                    href={`/partner/portal/folio/${f.id}`}
                    className="text-[13px] py-1.5 text-primary-600 inline-flex items-center gap-1 hover:underline"
                  >
                    Open folio <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4">
      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white mb-2`}>
        {icon}
      </div>
      <div className="text-[13px] text-slate-500 font-semibold">{label}</div>
      <div className="text-xl font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}

function BookingsList({
  title,
  empty,
  bookings,
  actionLabel,
  action,
  actionDisabled,
  busy,
}: {
  title: string;
  empty: string;
  bookings: any[];
  actionLabel: string;
  action: (b: any) => void;
  actionDisabled: (b: any) => boolean;
  busy: string | null;
}) {
  return (
    <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <span className="text-[13px] text-slate-500">{bookings.length}</span>
      </div>
      {bookings.length === 0 ? (
        <p className="px-5 py-8 text-center text-[15px] text-slate-500">{empty}</p>
      ) : (
        <div className="max-h-96 overflow-y-auto">
          <BookingRows
            bookings={bookings}
            busy={busy}
            actions={(b) => (actionDisabled(b) ? null : { label: actionLabel, run: () => action(b) })}
          />
        </div>
      )}
    </section>
  );
}


function BookingRows({
  bookings,
  busy,
  actions,
}: {
  bookings: any[];
  busy: string | null;
  actions: (b: any) => { label: string; run: () => void } | null;
}) {
  return (
    <ul className="divide-y divide-gray-100">
      {bookings.map((b: any) => {
        const act = actions(b);
        return (
          <li key={b.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-slate-900">
                {b.guestName || 'Guest'}
                {b.unitLabel && <span className="font-normal text-slate-600"> · {b.unitLabel}</span>}
              </div>
              <div className="text-[13px] text-slate-500 mt-0.5">
                {b.bookingNumber}{b.guestPhone ? ` · ${b.guestPhone}` : ''}
              </div>
              <div className="text-[13px] text-slate-500 flex flex-wrap items-center gap-3 mt-1">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(b.checkIn).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" /> {b.guestCount}
                </span>
                <StatusPill status={b.status} />
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-slate-900">{formatMoney(b.total)}</div>
              {b.status === 'checked_in' && b.folioId ? (
                <Link
                  href={`/partner/portal/folio/${b.folioId}`}
                  className="mt-1 inline-block px-3 py-2 min-h-[40px] rounded-lg bg-primary-600 text-white text-[13px] font-semibold"
                >
                  {b.folioBalance > 0 ? `Collect ${formatMoney(b.folioBalance)} and check out` : 'Open bill and check out'}
                </Link>
              ) : act && (
                <button
                  onClick={act.run}
                  disabled={busy === b.id}
                  className="mt-1 px-3 py-2 min-h-[40px] rounded-lg bg-primary-600 text-white text-[13px] font-semibold disabled:opacity-60"
                >
                  {busy === b.id ? 'Working...' : act.label}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
