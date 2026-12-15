'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Wallet, Landmark, ShieldCheck, Clock } from 'lucide-react';
import InvestorShell, { ErrorBanner } from '../_lib/InvestorShell';
import { investorApi, formatMoney, type InvestorBank, type InvestorPayout } from '../_lib/api';

export default function InvestorPayoutsPage() {
  return (
    <InvestorShell>
      <Body />
    </InvestorShell>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Scheduled', cls: 'bg-amber-50 text-amber-700' },
  processing: { label: 'Being paid', cls: 'bg-blue-50 text-blue-700' },
  completed: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700' },
  failed: { label: 'Failed, will retry', cls: 'bg-red-50 text-red-700' },
};

function Body() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bank, setBank] = useState<InvestorBank | null>(null);
  const [editing, setEditing] = useState(false);
  const [summary, setSummary] = useState({ earned: 0, notYetSettled: 0, inProcess: 0, paid: 0 });
  const [payouts, setPayouts] = useState<InvestorPayout[]>([]);
  const [form, setForm] = useState({ holderName: '', bankName: '', ifsc: '', accountNumber: '', confirmAccountNumber: '' });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const [b, p] = await Promise.all([investorApi.bank(), investorApi.payouts()]);
    if (p.error || !p.data) { setError(p.error || 'Could not load payouts'); setLoading(false); return; }
    setBank(b.data?.account ?? null);
    setSummary(p.data.summary);
    setPayouts(p.data.payouts || []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save() {
    setSaving(true); setMsg('');
    const r = await investorApi.saveBank(form);
    setSaving(false);
    if (r.error || r.data?.success === false) { setMsg(r.error || r.data?.message || 'Could not save bank details'); return; }
    setMsg(r.data?.message || 'Saved');
    setEditing(false);
    setForm({ holderName: '', bankName: '', ifsc: '', accountNumber: '', confirmAccountNumber: '' });
    load();
  }

  if (loading) return <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" /></div>;
  if (error) return <ErrorBanner message={error} />;

  const field = (k: keyof typeof form, label: string, extra = '') => (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-600 mb-1">{label}</span>
      <input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} inputMode={k.includes('ccount') ? 'numeric' : undefined}
        className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-sm ${extra}`} autoComplete="off" />
    </label>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Payouts</h1>
        <p className="text-sm text-slate-500">Your revenue share is settled to your bank account once a month.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ['Total revenue share', summary.earned],
          ['Waiting for next settlement', summary.notYetSettled],
          ['Being paid', summary.inProcess],
          ['Paid to you', summary.paid],
        ].map(([l, v]) => (
          <div key={l as string} className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">{l}</div>
            <div className="text-xl font-bold text-slate-900 mt-1">{formatMoney(v as number)}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Landmark className="w-5 h-5 text-emerald-700 mt-0.5" />
            <div>
              <h2 className="font-semibold text-slate-900">Bank account</h2>
              {bank ? (
                <p className="text-sm text-slate-600 mt-0.5">{bank.holderName}, {bank.bankName} {bank.accountMasked} ({bank.ifsc})</p>
              ) : (
                <p className="text-sm text-slate-500 mt-0.5">Add the account where your settlements should be paid.</p>
              )}
              {bank && (
                <p className={`text-xs mt-1 inline-flex items-center gap-1 ${bank.verified ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {bank.verified ? <ShieldCheck className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                  {bank.verified ? 'Verified by Naploo' : 'Naploo is verifying this account. Payouts start after it is verified.'}
                </p>
              )}
            </div>
          </div>
          {!editing && <button onClick={() => setEditing(true)} className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-slate-700 hover:bg-slate-50">{bank ? 'Change' : 'Add account'}</button>}
        </div>
        {editing && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {field('holderName', 'Account holder name')}
            {field('bankName', 'Bank name')}
            {field('ifsc', 'IFSC', 'uppercase')}
            <div />
            {field('accountNumber', 'Account number')}
            {field('confirmAccountNumber', 'Confirm account number')}
            <div className="sm:col-span-2 flex items-center gap-2">
              <button onClick={save} disabled={saving} className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60">{saving ? 'Saving…' : 'Save bank details'}</button>
              <button onClick={() => { setEditing(false); setMsg(''); }} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-slate-700">Cancel</button>
              <span className="text-xs text-slate-500">Changing the account needs verification again.</span>
            </div>
          </div>
        )}
        {msg && <p className="text-sm mt-3 text-slate-700" role="status">{msg}</p>}
      </div>

      {payouts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <Wallet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h2 className="font-semibold text-slate-700">No settlements yet</h2>
          <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">Once your pods earn, Naploo settles the balance to your bank account every month. TDS is deducted as per current Income Tax rules.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-[11px] text-slate-500">
                <th className="px-4 py-3">Settlement date</th>
                <th className="px-4 py-3 text-right">Earned</th>
                <th className="px-4 py-3 text-right">TDS</th>
                <th className="px-4 py-3 text-right">You receive</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {payouts.map((p) => {
                const st = STATUS[p.status] || { label: p.status, cls: 'bg-slate-50 text-slate-700' };
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-slate-600">{new Date(p.processed_at || p.created_at).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{formatMoney(p.amount)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{formatMoney(p.tds_deducted)}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatMoney(p.net_amount)}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${st.cls}`}>{st.label}</span>{p.failure_reason && <div className="text-xs text-red-600 mt-1">{p.failure_reason}</div>}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.transfer_id || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-500">Need a TDS and settlement statement for your CA? Email <a href="mailto:podowners@naploo.com" className="underline text-emerald-700">podowners@naploo.com</a> from your registered phone number.</p>
    </div>
  );
}
