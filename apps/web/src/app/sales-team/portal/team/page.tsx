'use client';

import TeamShell from '../_lib/TeamShell';
import { useTeamMe, ROLE_LABEL } from '../_lib/api';

export default function SalesTeamMyTeam() {
  const { data, loading, error } = useTeamMe();
  return (
    <TeamShell me={data} loading={loading} error={error}>
      <h1 className="text-xl font-bold text-slate-900 mb-1">My team</h1>
      <p className="text-sm text-slate-500 mb-4">People who report to you, directly or through a coordinator.</p>
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="bg-gray-50">{['Name', 'Role', 'Pod sets sold', 'Status'].map((h) => <th key={h} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
          <tbody>
            {data?.downline.map((d) => (
              <tr key={d.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-sm font-medium text-slate-800">{d.name}</td>
                <td className="px-4 py-3 text-sm">{ROLE_LABEL[d.role]}</td>
                <td className="px-4 py-3 text-sm">{d.pod_sets_sold}</td>
                <td className="px-4 py-3 text-sm">{d.active ? 'Active' : 'Left'}</td>
              </tr>
            ))}
            {data && data.downline.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">No one reports to you yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </TeamShell>
  );
}
