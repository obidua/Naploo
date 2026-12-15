'use client';

import Link from 'next/link';
import { Wallet, TrendingUp, Package, Users } from 'lucide-react';
import TeamShell from './_lib/TeamShell';
import { useTeamMe, ROLE_LABEL, money } from './_lib/api';

export default function SalesTeamDashboard() {
  const { data, loading, error } = useTeamMe();
  const m = data?.member;
  return (
    <TeamShell me={data} loading={loading} error={error}>
      {data && m && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{ROLE_LABEL[m.role]} dashboard</h1>
            <p className="text-sm text-slate-500">
              {m.active ? 'Active' : 'Left the team'}{m.parentName ? ` · Reports to ${m.parentName}` : ''}
            </p>
          </div>
          {!m.active && <div className="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3">You have left the team. Commission already earned on pod sales is still paid. Tail commission has stopped.</div>}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi icon={<Wallet className="w-5 h-5" />} label="Unpaid commission" value={money(data.totals.accrued)} />
            <Kpi icon={<TrendingUp className="w-5 h-5" />} label="Paid so far" value={money(data.totals.paid)} />
            <Kpi icon={<Package className="w-5 h-5" />} label="Pod sets sold" value={String(data.podSets.length)} />
            {m.role === 'executive'
              ? <Kpi icon={<Users className="w-5 h-5" />} label="Bank details" value={data.bank ? (data.bank.verified ? 'Verified' : 'Being verified') : 'Not added'} />
              : <Kpi icon={<Users className="w-5 h-5" />} label="People in your team" value={String(data.downline.length)} />}
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-2">How you earn</h2>
            <ul className="text-sm text-slate-600 space-y-1.5">
              <li><b>{data.rates.hardware}%</b> of the profit on each pod sale {m.role === 'executive' ? 'you make' : 'made in your team'}, paid after the 30 day refund window.</li>
              <li><b>{data.rates.tail}%</b> of Naploo's fee on bookings of those pods for {data.rates.tailMonths} months from the sale, paid once the stay is completed.</li>
              <li>These depend on real sales and real bookings. There is no fixed amount.</li>
            </ul>
            <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
              <div className="bg-slate-50 rounded-xl p-3"><div className="text-xs text-slate-500">From pod sales</div><div className="font-semibold">{money(data.totals.hardware)}</div></div>
              <div className="bg-slate-50 rounded-xl p-3"><div className="text-xs text-slate-500">From bookings</div><div className="font-semibold">{money(data.totals.tail)}</div></div>
            </div>
          </div>

          {!data.bank && <div className="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3">Your bank details are not on file. Give the signed form to Naploo admin so payouts can be made.</div>}

          <div className="bg-white border border-gray-200 rounded-2xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100"><h2 className="text-sm font-semibold text-slate-900">Latest commission</h2><Link href="/sales-team/portal/earnings" className="text-xs text-emerald-700 hover:underline">View all</Link></div>
            {data.entries.length === 0 ? <p className="p-5 text-sm text-slate-500">Nothing yet. Commission shows up after a pod sale or a booking.</p> : (
              <ul className="divide-y divide-gray-100">
                {data.entries.slice(0, 5).map((e) => (
                  <li key={e.id} className="px-5 py-3 flex justify-between text-sm"><span className="capitalize">{e.kind === 'tail' ? 'Booking commission' : 'Pod sale'} <span className="text-xs text-slate-400">{new Date(e.created_at).toLocaleDateString()}</span></span><span className="font-semibold">{money(e.amount)}</span></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </TeamShell>
  );
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="bg-white border border-gray-200 rounded-2xl p-4"><div className="text-emerald-600 mb-2">{icon}</div><div className="text-lg font-bold text-slate-900">{value}</div><div className="text-xs text-slate-500">{label}</div></div>;
}
