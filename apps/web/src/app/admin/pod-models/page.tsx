'use client';

// Admin: operating model and platform fee per pod set. Rules: docs/operating-models.md
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Layers, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';

interface Model { key: string; label: string; defaultFee: number; minFee: number; maxFee: number; pods?: string; runs?: string }
interface PodSetRow { id: string; set_number: string; ownership: string; operating_model: string | null; platform_fee_percent: string | null; business_name?: string; effectiveFee: number }

export default function AdminPodModelsPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [sets, setSets] = useState<PodSetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<PodSetRow | null>(null);

  async function load() {
    setLoading(true);
    const r = await api.get<{ models: Model[]; podSets: PodSetRow[] }>('/api/v1/admin/pod-models');
    setLoading(false);
    if (r.data) { setModels(r.data.models); setSets(r.data.podSets); }
  }
  useEffect(() => { load(); }, []);
  const label = (k: string | null) => (k ? models.find((m) => m.key === k)?.label || k : 'Standard (legacy)');

  return (
    <main className="min-h-screen bg-slate-50 p-6 max-w-7xl mx-auto">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3"><ArrowLeft className="w-4 h-4" /> Admin</Link>
      <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2 mb-1"><Layers className="w-6 h-6 text-emerald-600" /> Pod operating models</h1>
      <p className="text-sm text-slate-500 mb-4">The platform fee is Naploo's share of the booking amount before GST. The rest goes to whoever owns or hosts the pod set. A pod set with no model uses the standard 40% fee.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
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
            <thead><tr className="bg-gray-50">{['Pod set', 'Property', 'Ownership', 'Model', 'Naploo fee', ''].map((h, i) => <th key={i} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead>
            <tbody>
              {sets.map((s) => (
                <tr key={s.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 text-sm font-mono">{s.set_number}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{s.business_name || '—'}</td>
                  <td className="px-4 py-3 text-sm capitalize">{s.ownership}</td>
                  <td className="px-4 py-3 text-sm">{label(s.operating_model)}</td>
                  <td className="px-4 py-3 text-sm font-semibold">{Number(s.effectiveFee)}%</td>
                  <td className="px-4 py-3 text-right"><button onClick={() => setEdit(s)} className="text-xs text-emerald-700 hover:underline">Change</button></td>
                </tr>
              ))}
              {sets.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">No pod sets yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {edit && <EditModal set={edit} models={models} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </main>
  );
}

function EditModal({ set, models, onClose, onSaved }: { set: PodSetRow; models: Model[]; onClose: () => void; onSaved: () => void }) {
  const [model, setModel] = useState(set.operating_model || '');
  const cur = models.find((m) => m.key === model);
  const [fee, setFee] = useState(String(set.platform_fee_percent ?? cur?.defaultFee ?? ''));
  const [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await api.put<{ success: boolean; message?: string }>(`/api/v1/admin/pod-sets/${set.id}/model`, { model: model || null, feePercent: model && fee !== '' ? Number(fee) : undefined });
    if (r.error || r.data?.success === false) return setErr(r.data?.message || r.error || 'Failed');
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
        <p className="text-xs text-slate-500">Applies to new bookings only. Existing bookings keep the split they were made with.</p>
        {err && <p className="text-xs text-red-600">{err}</p>}
        <div className="flex gap-2"><button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm">Cancel</button><button className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm">Save</button></div>
      </form>
    </div>
  );
}
