'use client';

import { useEffect, useState } from 'react';
import { Loader2, TrendingUp, IndianRupee, Calendar } from 'lucide-react';
import PortalShell, { ErrorBanner } from '../_lib/PortalShell';
import { api } from '@/lib/api';
import { getMyHotel, getPartnerBookings, computeEarnings, type PartnerBooking } from '../_lib/api';

function formatINR(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}

export default function EarningsPage() {
  return (
    <PortalShell>
      <Body />
    </PortalShell>
  );
}

function Body() {
  const [bookings, setBookings] = useState<PartnerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const h = await getMyHotel();
      if (!h) {
        setError('No hotel linked to this account.');
        setLoading(false);
        return;
      }
      const b = await getPartnerBookings(h.id);
      if (active) {
        setBookings(b);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary-600 mx-auto" />
      </div>
    );
  }
  if (error) return <ErrorBanner message={error} />;

  const earnings = computeEarnings(bookings);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[28px] leading-tight">Earnings</h1>
        <p className="text-[15px] text-slate-500 mt-1">Real-time view of revenue from confirmed and completed bookings.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Total revenue" value={formatINR(earnings.totalRevenue)} icon={<IndianRupee />} color="from-green-500 to-emerald-500" />
        <Stat label="Your share" value={formatINR(earnings.myShare)} icon={<TrendingUp />} color="from-teal-500 to-teal-500" />
        <Stat label="Last 30 days" value={formatINR(earnings.last30Share)} icon={<Calendar />} color="from-blue-500 to-cyan-500" />
        <Stat label="Bookings" value={String(earnings.revenueBookings)} icon={<Calendar />} color="from-amber-500 to-orange-500" />
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-[17px] font-semibold text-slate-900 mb-2">Revenue split</h2>
        <p className="text-[15px] text-slate-600 leading-relaxed">
          Naploo splits revenue between you (the hotel) and Naploo on every confirmed booking. Pods: <b>60% owner / 40% Naploo</b>. Rooms: <b>~82% hotel / 18% Naploo</b>. GST is collected on top of subtotal (12% on pods and rooms ≤ ₹7,500; 18% on rooms above ₹7,500). Settlements are paid to the bank account below once Naploo has verified it.
        </p>
      </div>

      <BankCard />
      <Settlements />
    </div>
  );
}

function Stat({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4">
      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white mb-2`}>
        {icon}
      </div>
      <div className="text-[13px] text-slate-600 font-semibold">{label}</div>
      <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}

interface BankAccount { holderName: string; bankName: string; ifsc: string; accountMasked: string; verified: boolean }
interface Settlement { id: string; amount: string; tds_deducted: string; net_amount: string; status: string; transfer_id: string | null; processed_at: string | null; failure_reason: string | null; period_start: string | null; period_end: string | null }

function BankCard() {
  const [acct, setAcct] = useState<BankAccount | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ holderName: '', bankName: '', ifsc: '', accountNumber: '', confirmAccountNumber: '' });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await api.get<{ success: boolean; account: BankAccount | null }>('/api/v1/pms/bank-account');
    setAcct(r.data?.success ? r.data.account : null);
  }
  useEffect(() => { load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = await api.put<{ success: boolean; message?: string }>('/api/v1/pms/bank-account', f);
    setBusy(false);
    if (r.data?.success) { setMsg({ ok: true, text: r.data.message || 'Saved' }); setEditing(false); setF({ holderName: '', bankName: '', ifsc: '', accountNumber: '', confirmAccountNumber: '' }); load(); }
    else setMsg({ ok: false, text: r.error || r.data?.message || 'Could not save bank details' });
  }
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-[15px]';
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      <h2 className="text-[17px] font-semibold text-slate-900 mb-2">Bank account for settlements</h2>
      {acct === undefined ? <Loader2 className="w-5 h-5 animate-spin text-primary-600" /> : acct && !editing ? (
        <div className="text-[15px] text-slate-700 space-y-1">
          <p><b>{acct.holderName}</b>, {acct.bankName}</p>
          <p>Account {acct.accountMasked}, IFSC {acct.ifsc}</p>
          <p className={acct.verified ? 'text-emerald-700' : 'text-amber-700'}>{acct.verified ? 'Verified by Naploo' : 'Waiting for Naploo to verify. Payouts start after verification.'}</p>
          <button type="button" onClick={() => setEditing(true)} className="mt-2 text-teal-700 underline">Change bank details</button>
          <p className="text-[13px] text-slate-500">Changing the account needs verification again.</p>
        </div>
      ) : (
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-3">
          <label className="text-[14px] text-slate-600">Account holder name<input className={input} value={f.holderName} onChange={(e) => setF({ ...f, holderName: e.target.value })} required /></label>
          <label className="text-[14px] text-slate-600">Bank name<input className={input} value={f.bankName} onChange={(e) => setF({ ...f, bankName: e.target.value })} required /></label>
          <label className="text-[14px] text-slate-600">Account number<input className={input} inputMode="numeric" autoComplete="off" value={f.accountNumber} onChange={(e) => setF({ ...f, accountNumber: e.target.value })} required /></label>
          <label className="text-[14px] text-slate-600">Confirm account number<input className={input} inputMode="numeric" autoComplete="off" value={f.confirmAccountNumber} onChange={(e) => setF({ ...f, confirmAccountNumber: e.target.value })} required /></label>
          <label className="text-[14px] text-slate-600">IFSC<input className={input} value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} maxLength={11} required /></label>
          <div className="flex items-end gap-2">
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-teal-700 text-white text-[15px] disabled:opacity-60">{busy ? 'Saving' : 'Save bank details'}</button>
            {acct && <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 text-[15px] text-slate-600">Cancel</button>}
          </div>
        </form>
      )}
      {msg && <p role="alert" className={`mt-3 text-[14px] ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
    </div>
  );
}

function Settlements() {
  const [rows, setRows] = useState<Settlement[] | null>(null);
  useEffect(() => {
    api.get<{ success: boolean; settlements: Settlement[] }>('/api/v1/pms/settlements').then((r) => setRows(r.data?.success ? r.data.settlements : []));
  }, []);
  const inr = (v: string | number) => `₹${Number(v).toLocaleString('en-IN')}`;
  const d = (v: string | null) => (v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const label: Record<string, string> = { pending: 'Being prepared', processing: 'Being paid', completed: 'Paid', failed: 'Failed' };
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      <h2 className="text-[17px] font-semibold text-slate-900 mb-2">Settlements</h2>
      {rows === null ? <Loader2 className="w-5 h-5 animate-spin text-primary-600" /> : rows.length === 0 ? (
        <p className="text-[15px] text-slate-500">No settlements yet. Naploo prepares one for each period after guests check out.</p>
      ) : (
        <div className="overflow-x-auto"><table className="w-full text-[14px]">
          <thead><tr className="text-left text-slate-500"><th className="py-2">Period</th><th>Amount</th><th>TDS</th><th>You receive</th><th>Status</th></tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.id} className="border-t border-gray-100">
              <td className="py-2">{d(s.period_start)} to {d(s.period_end)}</td>
              <td>{inr(s.amount)}</td><td>{inr(s.tds_deducted || 0)}</td><td className="font-semibold">{inr(s.net_amount)}</td>
              <td>{label[s.status] || s.status}{s.status === 'completed' && s.transfer_id ? `, ref ${s.transfer_id}` : ''}{s.status === 'failed' && s.failure_reason ? `: ${s.failure_reason}` : ''}</td>
            </tr>))}</tbody>
        </table></div>
      )}
    </div>
  );
}
