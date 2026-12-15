'use client';

import TeamShell from '../_lib/TeamShell';
import { useTeamMe } from '../_lib/api';

export default function SalesTeamPods() {
  const { data, loading, error } = useTeamMe();
  const until = (d: string | null) => { if (!d) return '—'; const x = new Date(d); x.setMonth(x.getMonth() + (data?.rates.tailMonths ?? 24)); return x.toLocaleDateString(); };
  return (
    <TeamShell me={data} loading={loading} error={error}>
      <h1 className="text-xl font-bold text-slate-900 mb-1">Pods sold</h1>
      <p className="text-sm text-slate-500 mb-4">Pod sets sold by you{data?.member?.role !== 'executive' ? ' and your team' : ''}, and their bookings.</p>
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="bg-gray-50">{['Pod set', 'Sold by', 'Sold on', 'Booking commission until', 'Bookings'].map((h) => <th key={h} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
          <tbody>
            {data?.podSets.map((p) => (
              <tr key={p.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-sm font-mono">{p.set_number}</td>
                <td className="px-4 py-3 text-sm">{p.sold_by}</td>
                <td className="px-4 py-3 text-sm">{p.sold_at ? new Date(p.sold_at).toLocaleDateString() : '—'}</td>
                <td className="px-4 py-3 text-sm">{p.sold_via_distributor ? 'Not applicable (distributor sale)' : until(p.sold_at)}</td>
                <td className="px-4 py-3 text-sm">{p.bookings}</td>
              </tr>
            ))}
            {data && data.podSets.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">No pod sets tagged to you yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </TeamShell>
  );
}
