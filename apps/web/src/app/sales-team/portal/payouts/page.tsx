'use client';

import TeamShell from '../_lib/TeamShell';
import { useTeamMe, money } from '../_lib/api';

export default function SalesTeamPayouts() {
  const { data, loading, error } = useTeamMe();
  const b = data?.bank;
  return (
    <TeamShell me={data} loading={loading} error={error}>
      <h1 className="text-xl font-bold text-slate-900 mb-4">Payouts</h1>
      <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-4">
        <h2 className="text-sm font-semibold text-slate-900 mb-2">Bank account</h2>
        {b ? (
          <p className="text-sm text-slate-600">{b.holderName} · {b.bankName} · {b.accountMasked} · {b.ifsc} · <b className={b.verified ? 'text-emerald-700' : 'text-amber-700'}>{b.verified ? 'Verified' : 'Being verified'}</b></p>
        ) : <p className="text-sm text-slate-500">Not on file. Give the signed bank form to Naploo admin. Payouts start after it is verified.</p>}
      </div>
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="bg-gray-50">{['Date', 'Amount', 'TDS', 'You receive', 'Status', 'Reference'].map((h) => <th key={h} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
          <tbody>
            {data?.payouts.map((p) => (
              <tr key={p.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(p.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-sm">{money(p.amount)}</td>
                <td className="px-4 py-3 text-sm">{money(p.tds_deducted)}</td>
                <td className="px-4 py-3 text-sm font-semibold">{money(p.net_amount)}</td>
                <td className="px-4 py-3 text-sm capitalize">{p.status}{p.failure_reason ? ` · ${p.failure_reason}` : ''}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.transfer_id || '—'}</td>
              </tr>
            ))}
            {data && data.payouts.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">No payouts yet. Naploo settles commission once a month.</td></tr>}
          </tbody>
        </table>
      </div>
    </TeamShell>
  );
}
