'use client';

import TeamShell from '../_lib/TeamShell';
import { useTeamMe, money } from '../_lib/api';

const STATUS: Record<string, string> = { accrued: 'Unpaid', paid: 'Paid', reversed: 'Reversed' };

export default function SalesTeamEarnings() {
  const { data, loading, error } = useTeamMe();
  return (
    <TeamShell me={data} loading={loading} error={error}>
      <h1 className="text-xl font-bold text-slate-900 mb-1">Commission</h1>
      <p className="text-sm text-slate-500 mb-4">Every pod sale and booking that earned you commission.</p>
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="bg-gray-50">{['Date', 'Type', 'Reference', 'On', 'Rate', 'Amount', 'Status'].map((h) => <th key={h} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
          <tbody>
            {data?.entries.map((e) => (
              <tr key={e.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(e.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-sm">{e.kind === 'tail' ? 'Booking commission' : 'Pod sale'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{e.ref || '—'}</td>
                <td className="px-4 py-3 text-sm">{money(e.base_amount)}</td>
                <td className="px-4 py-3 text-sm">{Number(e.percent)}%</td>
                <td className="px-4 py-3 text-sm font-semibold">{money(e.amount)}</td>
                <td className="px-4 py-3 text-sm">{STATUS[e.status] || e.status}</td>
              </tr>
            ))}
            {data && data.entries.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">No commission yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </TeamShell>
  );
}
