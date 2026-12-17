'use client';

// Admin: operating model and platform fee per pod set. Rules: docs/operating-models.md
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Layers, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';

interface Model { key: string; label: string; defaultFee: number; minFee: number; maxFee: number; pods?: string; runs?: string }
interface PodSetRow { id: string; set_number: string; ownership: string; operating_model: string | null; platform_fee_percent: string | null; business_name?: string; effectiveFee: number; installed_at?: string | null; distributor_id?: string | null }
interface MinFeeRow { id: string; month: string; set_number: string; business_name?: string; operating_model: string; pods: number; minimum: string; fee_taken: string; shortfall: string; applied: string; remaining: number; status: string }
interface Distributor { id: string; name: string; city: string | null; tier: string; active: boolean; pod_sets: number; accrued: number; paid: number }

export default function AdminPodModelsPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [sets, setSets] = useState<PodSetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<PodSetRow | null>(null);
  const [dists, setDists] = useState<Distributor[]>([]);
  const [newDist, setNewDist] = useState({ name: '', city: '', phone: '' });
  const [minRows, setMinRows] = useState<MinFeeRow[]>([]);
  const [minPerPod, setMinPerPod] = useState(15000);
  const [minMonth, setMinMonth] = useState(() => { const n = new Date(); const p = new Date(n.getFullYear(), n.getMonth() - 1, 1); return `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}`; });
  const [minMsg, setMinMsg] = useState('');

  async function load() {
    setLoading(true);
    const r = await api.get<{ models: Model[]; podSets: PodSetRow[] }>('/api/v1/admin/pod-models');
    setLoading(false);
    if (r.data) { setModels(r.data.models); setSets(r.data.podSets); }
    const d = await api.get<{ distributors: Distributor[] }>('/api/v1/admin/distributors');
    if (d.data) setDists(d.data.distributors);
    const m = await api.get<{ adjustments: MinFeeRow[]; config: { perPod: number } }>('/api/v1/admin/min-fee');
    if (m.data) { setMinRows(m.data.adjustments); setMinPerPod(m.data.config.perPod); }
  }
  async function runMinFee(e: React.FormEvent) {
    e.preventDefault();
    setMinMsg('');
    const r = await api.post<{ success: boolean; count?: number; shortfallTotal?: number; message?: string }>('/api/v1/admin/min-fee/run', { month: minMonth });
    if (r.data?.success) setMinMsg(`${r.data.count} pod sets checked for ${minMonth}. Shortfall ₹${Number(r.data.shortfallTotal || 0).toLocaleString('en-IN')}.`);
    else setMinMsg(r.error || (r as any).data?.message || 'Could not run');
    load();
  }
  async function addDist(e: React.FormEvent) {
    e.preventDefault();
    if (!newDist.name.trim()) return;
    await api.post('/api/v1/admin/distributors', { name: newDist.name.trim(), city: newDist.city || undefined, phone: newDist.phone || undefined });
    setNewDist({ name: '', city: '', phone: '' });
    load();
  }
  async function toggleTier(d: Distributor) {
    await api.patch(`/api/v1/admin/distributors/${d.id}`, { tier: d.tier === 'gold' ? 'standard' : 'gold' });
    load();
  }
  useEffect(() => { load(); }, []);
  const label = (k: string | null) => (k ? models.find((m) => m.key === k)?.label || k : 'Standard (legacy)');

  return (
    <main className="min-h-screen bg-slate-50 p-6 max-w-7xl mx-auto">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3"><ArrowLeft className="w-4 h-4" /> Admin</Link>
      <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2 mb-1"><Layers className="w-6 h-6 text-emerald-600" /> Pod operating models</h1>
      <p className="text-sm text-slate-500 mb-4">The platform fee is Naploo's share of the booking amount before GST. The rest goes to whoever owns or hosts the pod set. A pod set with no model uses the standard 40% fee. Marketplace (owner-funded) pods pay by booking source: Naploo website, app or OTA bookings pay the model fee for 5 years from the install date and 18% after. Walk-in and phone bookings pay 10% for 5 years and nothing after. Listing partner (hotel with its own pods) pays the model fee, default 18%, on Naploo bookings only and 0% on its own bookings, with no term. The distributor who sold the pod earns 20% of Naploo's fee (Gold 25%) for the same 5 years.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        {models.map((m) => (
          <div key={m.key} className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="font-semibold text-slate-900">{m.label}</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">{m.defaultFee}%</div>
            <div className="text-xs text-slate-500">Allowed {m.minFee}% to {m.maxFee}%</div>
            <p className="text-xs text-slate-500 mt-2">Pods: {m.pods}. Run by: {m.runs}.</p>
          </div>
        ))}
      </div>

      {loading ? <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" /></div> : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="bg-gray-50">{['Pod set', 'Property', 'Ownership', 'Model', 'Naploo fee', 'Distributor', ''].map((h, i) => <th key={i} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
            <tbody>
              {sets.map((s) => (
                <tr key={s.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 text-sm font-mono">{s.set_number}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{s.business_name || '—'}</td>
                  <td className="px-4 py-3 text-sm capitalize">{s.ownership}</td>
                  <td className="px-4 py-3 text-sm">{label(s.operating_model)}</td>
                  <td className="px-4 py-3 text-sm font-semibold">{s.operating_model === 'marketplace' ? `${Number(s.effectiveFee)}% / 10%` : s.operating_model === 'listing' ? `${Number(s.effectiveFee)}% / 0%` : `${Number(s.effectiveFee)}%`}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{dists.find((d) => d.id === s.distributor_id)?.name || '—'}</td>
                  <td className="px-4 py-3 text-right"><button onClick={() => setEdit(s)} className="text-xs text-emerald-700 hover:underline">Change</button></td>
                </tr>
              ))}
              {sets.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">No pod sets yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-2">Distributors</h2>
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto mb-3">
        <table className="w-full text-left">
          <thead><tr className="bg-gray-50">{['Name', 'City', 'Tier', 'Pod sets', 'Accrued', 'Paid', ''].map((h, i) => <th key={i} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
          <tbody>
            {dists.map((d) => (
              <tr key={d.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-sm font-medium">{d.name}</td>
                <td className="px-4 py-3 text-sm text-slate-600">{d.city || '—'}</td>
                <td className="px-4 py-3 text-sm capitalize">{d.tier} ({d.tier === 'gold' ? 25 : 20}%)</td>
                <td className="px-4 py-3 text-sm">{d.pod_sets}</td>
                <td className="px-4 py-3 text-sm">₹{Number(d.accrued).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-sm">₹{Number(d.paid).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-right"><button onClick={() => toggleTier(d)} className="text-xs text-emerald-700 hover:underline">{d.tier === 'gold' ? 'Make standard' : 'Make gold'}</button></td>
              </tr>
            ))}
            {dists.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-sm text-slate-500">No distributors yet. Add one below.</td></tr>}
          </tbody>
        </table>
      </div>
      <form onSubmit={addDist} className="flex flex-wrap gap-2">
        <input className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white" placeholder="Distributor name" value={newDist.name} onChange={(e) => setNewDist({ ...newDist, name: e.target.value })} />
        <input className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white" placeholder="City" value={newDist.city} onChange={(e) => setNewDist({ ...newDist, city: e.target.value })} />
        <input className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white" placeholder="Mobile" value={newDist.phone} onChange={(e) => setNewDist({ ...newDist, phone: e.target.value })} />
        <button className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm">Add distributor</button>
      </form>
      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-2">Minimum monthly fee</h2>
      <p className="text-sm text-slate-500 mb-3">Naploo managed (FOCO) and Pod owner lease sets owe the higher of the percentage fee and ₹{minPerPod.toLocaleString('en-IN')} per pod each month. The month of install is free. Run a finished month to record any shortfall. It is taken from the next payout (hotel or pod owner), never below zero, and what is left carries over.</p>
      <form onSubmit={runMinFee} className="flex flex-wrap gap-2 mb-3 items-center">
        <input type="month" className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white" value={minMonth} onChange={(e) => setMinMonth(e.target.value)} />
        <button className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm">Calculate month</button>
        {minMsg && <span className="text-sm text-slate-600">{minMsg}</span>}
      </form>
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto mb-3">
        <table className="w-full text-left">
          <thead><tr className="bg-gray-50">{['Month', 'Pod set', 'Property', 'Pods', 'Minimum', 'Fee on bookings', 'Shortfall', 'Taken', 'Still due'].map((h, i) => <th key={i} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
          <tbody>
            {minRows.map((r) => (
              <tr key={r.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-sm">{r.month}</td>
                <td className="px-4 py-3 text-sm font-medium">{r.set_number}</td>
                <td className="px-4 py-3 text-sm text-slate-600">{r.business_name || '—'}</td>
                <td className="px-4 py-3 text-sm">{r.pods}</td>
                <td className="px-4 py-3 text-sm">₹{Number(r.minimum).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-sm">₹{Number(r.fee_taken).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-sm">₹{Number(r.shortfall).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-sm">₹{Number(r.applied).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-sm font-medium">₹{Number(r.remaining).toLocaleString('en-IN')}</td>
              </tr>
            ))}
            {minRows.length === 0 && <tr><td colSpan={9} className="px-4 py-6 text-center text-sm text-slate-500">Nothing recorded yet. Calculate a finished month above.</td></tr>}
          </tbody>
        </table>
      </div>
      {edit && <EditModal set={edit} models={models} dists={dists} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </main>
  );
}

function EditModal({ set, models, dists, onClose, onSaved }: { set: PodSetRow; models: Model[]; dists: Distributor[]; onClose: () => void; onSaved: () => void }) {
  const [model, setModel] = useState(set.operating_model || '');
  const cur = models.find((m) => m.key === model);
  const [fee, setFee] = useState(String(set.platform_fee_percent ?? cur?.defaultFee ?? ''));
  const [distId, setDistId] = useState(set.distributor_id || '');
  const [installed, setInstalled] = useState(set.installed_at ? String(set.installed_at).slice(0, 10) : '');
  const [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await api.put<{ success: boolean; message?: string }>(`/api/v1/admin/pod-sets/${set.id}/model`, { model: model || null, feePercent: model && fee !== '' ? Number(fee) : undefined });
    if (r.error || r.data?.success === false) return setErr(r.data?.message || r.error || 'Failed');
    if (distId !== (set.distributor_id || '') || installed !== (set.installed_at ? String(set.installed_at).slice(0, 10) : '')) {
      const d = await api.put<{ success: boolean; message?: string }>(`/api/v1/admin/pod-sets/${set.id}/distributor`, { distributorId: distId || null, installedAt: installed || undefined });
      if (d.error || d.data?.success === false) return setErr(d.data?.message || d.error || 'Failed');
    }
    onSaved();
  }
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={save} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold text-slate-900">Pod set {set.set_number}</h3>
        <select className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm" value={model} onChange={(e) => { setModel(e.target.value); setFee(String(models.find((m) => m.key === e.target.value)?.defaultFee ?? '')); }}>
          <option value="">Standard (legacy 40% fee)</option>
          {models.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
        {cur && (
          <label className="block text-sm text-slate-600">Naploo fee % ({cur.minFee} to {cur.maxFee})
            <input type="number" min={cur.minFee} max={cur.maxFee} step="0.5" className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-sm" value={fee} onChange={(e) => setFee(e.target.value)} />
          </label>
        )}
        <label className="block text-sm text-slate-600">Install date (the 5-year fee term starts here)
          <input type="date" className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-sm" value={installed} onChange={(e) => setInstalled(e.target.value)} />
        </label>
        <label className="block text-sm text-slate-600">Distributor who sold this pod set
          <select className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-sm" value={distId} onChange={(e) => setDistId(e.target.value)}>
            <option value="">None</option>
            {dists.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}{d.city ? `, ${d.city}` : ''}</option>)}
          </select>
        </label>
        <p className="text-xs text-slate-500">Applies to new bookings only. Existing bookings keep the split they were made with.</p>
        {err && <p className="text-xs text-red-600">{err}</p>}
        <div className="flex gap-2"><button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm">Cancel</button><button className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm">Save</button></div>
      </form>
    </div>
  );
}
