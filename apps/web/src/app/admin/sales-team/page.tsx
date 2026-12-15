'use client';

// Admin: sales team (field executive, coordinator, team leader). Rules: docs/sales-team-commission.md
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Users, Plus, X, ArrowLeft, Banknote, Tag, Undo2 } from 'lucide-react';
import { api } from '@/lib/api';

interface Member { id: string; user_id: string; name: string; role: 'executive' | 'coordinator' | 'leader'; parent_id: string | null; active: boolean; accrued: number; paid: number; bank_verified: boolean | null; joined_at: string }
interface Entry { id: string; member_name: string; kind: string; ref?: string; base_amount: string; percent: string; amount: string; status: string; created_at: string }
interface PodSetRow { id: string; set_number: string; business_name?: string }
const ROLE_LABEL: Record<string, string> = { executive: 'Field executive', coordinator: 'Coordinator', leader: 'Team leader' };
const PARENT_ROLE: Record<string, string> = { executive: 'coordinator', coordinator: 'leader' };
const inr = (n: number | string) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const input = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm';

export default function AdminSalesTeamPage() {
  const [tab, setTab] = useState<'members' | 'entries' | 'tools'>('members');
  const [members, setMembers] = useState<Member[]>([]);
  const [rates, setRates] = useState<{ hardware: number[]; tail: number[]; tailMonths: number } | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [podSets, setPodSets] = useState<PodSetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<null | 'member' | { bank: Member }>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    setLoading(true);
    const [t, e, p] = await Promise.all([
      api.get<{ members: Member[]; rates: any }>('/api/v1/admin/team'),
      api.get<{ entries: Entry[] }>('/api/v1/admin/team/entries'),
      api.get<{ podSets: PodSetRow[] }>('/api/v1/admin/pod-models'),
    ]);
    setLoading(false);
    if (t.data?.members) { setMembers(t.data.members); setRates(t.data.rates); }
    if (e.data?.entries) setEntries(e.data.entries);
    if (p.data?.podSets) setPodSets(p.data.podSets);
  }
  useEffect(() => { load(); }, []);

  async function toggleActive(m: Member) {
    if (m.active && !confirm(`${m.name} leaves the team? Their earned hardware commission is still paid, but they stop earning tail from now.`)) return;
    await api.patch(`/api/v1/admin/team/members/${m.id}`, { active: !m.active });
    load();
  }
  async function reverse(id: string) {
    if (!confirm('Reverse this unpaid entry?')) return;
    const r = await api.post<{ success: boolean; message?: string }>(`/api/v1/admin/team/entries/${id}/reverse`, {});
    if (r.error || r.data?.success === false) alert(r.error || r.data?.message || 'Failed');
    load();
  }
  async function verifyBank(m: Member, verified: boolean) {
    const r = await api.post<{ success: boolean; message?: string }>(`/api/v1/admin/team/members/${m.id}/bank-verified`, { verified });
    if (r.error || r.data?.success === false) alert(r.error || r.data?.message || 'Failed');
    load();
  }

  const byId = Object.fromEntries(members.map((m) => [m.id, m]));
  const totalAccrued = members.reduce((s, m) => s + Number(m.accrued), 0);
  const totalPaid = members.reduce((s, m) => s + Number(m.paid), 0);

  return (
    <main className="min-h-screen bg-slate-50 p-6 max-w-7xl mx-auto">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3"><ArrowLeft className="w-4 h-4" /> Admin</Link>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><Users className="w-6 h-6 text-emerald-600" /> Sales team</h1>
          <p className="text-sm text-slate-500">Field executives, coordinators and team leaders. Hardware commission {rates?.hardware.join('/')}% of profit. Tail {rates?.tail.join('/')}% of Naploo's fee for {rates?.tailMonths} months.</p>
        </div>
        <button onClick={() => setModal('member')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold"><Plus className="w-4 h-4" /> Add member</button>
      </div>

      <div className="grid sm:grid-cols-4 gap-3 mb-4">
        <Stat label="Members" value={String(members.filter((m) => m.active).length)} />
        <Stat label="Unpaid commission" value={inr(totalAccrued)} />
        <Stat label="Paid so far" value={inr(totalPaid)} />
        <Stat label="Bank not verified" value={String(members.filter((m) => m.active && !m.bank_verified).length)} />
      </div>

      <div className="flex gap-2 mb-4">
        {([['members', 'Members'], ['entries', 'Commission entries'], ['tools', 'Record a sale']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-xl text-sm font-medium ${tab === k ? 'bg-emerald-600 text-white' : 'bg-white border border-gray-200 text-slate-600'}`}>{l}</button>
        ))}
      </div>
      {msg && <div className="mb-3 text-sm bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3">{msg}</div>}

      {loading ? <Spinner /> : tab === 'members' ? (
        <Table heads={['Member', 'Role', 'Reports to', 'Unpaid', 'Paid', 'Bank', 'Status', '']}>
          {members.map((m) => (
            <tr key={m.id} className="border-t border-gray-100">
              <td className="px-4 py-3 text-sm font-medium text-slate-800">{m.name}</td>
              <td className="px-4 py-3 text-sm">{ROLE_LABEL[m.role]}</td>
              <td className="px-4 py-3 text-sm text-slate-500">{m.parent_id ? byId[m.parent_id]?.name : '—'}</td>
              <td className="px-4 py-3 text-sm">{inr(m.accrued)}</td>
              <td className="px-4 py-3 text-sm">{inr(m.paid)}</td>
              <td className="px-4 py-3 text-sm">
                {m.bank_verified === null ? <span className="text-slate-400">Not added</span> : m.bank_verified ? <span className="text-emerald-700">Verified</span> : <span className="text-amber-700">Unverified</span>}
              </td>
              <td className="px-4 py-3 text-sm">{m.active ? 'Active' : 'Left'}</td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                <button onClick={() => setModal({ bank: m })} className="text-xs text-emerald-700 hover:underline mr-3"><Banknote className="w-3.5 h-3.5 inline" /> Bank</button>
                {m.bank_verified === false && <button onClick={() => verifyBank(m, true)} className="text-xs text-emerald-700 hover:underline mr-3">Mark verified</button>}
                <button onClick={() => toggleActive(m)} className="text-xs text-slate-500 hover:underline">{m.active ? 'Mark as left' : 'Reactivate'}</button>
              </td>
            </tr>
          ))}
          {members.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">No team members yet. Add a team leader first, then coordinators, then field executives.</td></tr>}
        </Table>
      ) : tab === 'entries' ? (
        <Table heads={['Date', 'Member', 'Type', 'Reference', 'Base', '%', 'Amount', 'Status', '']}>
          {entries.map((e) => (
            <tr key={e.id} className="border-t border-gray-100">
              <td className="px-4 py-3 text-xs text-slate-500">{new Date(e.created_at).toLocaleDateString()}</td>
              <td className="px-4 py-3 text-sm">{e.member_name}</td>
              <td className="px-4 py-3 text-sm capitalize">{e.kind}</td>
              <td className="px-4 py-3 text-xs text-slate-500">{e.ref || '—'}</td>
              <td className="px-4 py-3 text-sm">{inr(e.base_amount)}</td>
              <td className="px-4 py-3 text-sm">{Number(e.percent)}%</td>
              <td className="px-4 py-3 text-sm font-semibold">{inr(e.amount)}</td>
              <td className="px-4 py-3 text-sm capitalize">{e.status}</td>
              <td className="px-4 py-3 text-right">{e.status === 'accrued' && <button onClick={() => reverse(e.id)} className="text-xs text-red-600 hover:underline"><Undo2 className="w-3.5 h-3.5 inline" /> Reverse</button>}</td>
            </tr>
          ))}
          {entries.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-sm text-slate-500">No commission entries yet.</td></tr>}
        </Table>
      ) : (
        <Tools members={members} podSets={podSets} onDone={(m) => { setMsg(m); load(); }} />
      )}

      {modal === 'member' && <MemberModal members={members} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
      {modal && typeof modal === 'object' && <BankModal member={modal.bank} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </main>
  );
}

function Tools({ members, podSets, onDone }: { members: Member[]; podSets: PodSetRow[]; onDone: (m: string) => void }) {
  const execs = members.filter((m) => m.role === 'executive' && m.active);
  const [sold, setSold] = useState({ podSetId: '', memberId: '', viaDistributor: false });
  const [hw, setHw] = useState({ memberId: '', ref: '', profit: '', podSetId: '' });
  async function tag(e: React.FormEvent) {
    e.preventDefault();
    const r = await api.put<{ success: boolean; message?: string }>(`/api/v1/admin/pod-sets/${sold.podSetId}/sold-by`, { memberId: sold.memberId || null, viaDistributor: sold.viaDistributor });
    if (r.error || r.data?.success === false) return alert(r.error || r.data?.message || 'Failed');
    onDone('Pod set tagged. The 24 month tail clock starts today.');
  }
  async function hardware(e: React.FormEvent) {
    e.preventDefault();
    const r = await api.post<{ success: boolean; created?: any[]; message?: string }>('/api/v1/admin/team/hardware', { memberId: hw.memberId, ref: hw.ref, profit: Number(hw.profit), podSetId: hw.podSetId || undefined });
    if (r.error || r.data?.success === false) return alert(r.error || r.data?.message || 'Failed');
    onDone(r.data?.created?.length ? `Hardware commission added for ${r.data.created.length} member(s).` : 'This reference was already recorded, nothing added.');
  }
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <form onSubmit={tag} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        <h3 className="font-semibold text-slate-900 flex items-center gap-2"><Tag className="w-4 h-4" /> Tag a pod set to the seller</h3>
        <p className="text-xs text-slate-500">Starts the tail on that pod set's bookings. Leave the seller empty to remove the tag. Pod sets sold through a distributor earn no tail.</p>
        <select required className={input} value={sold.podSetId} onChange={(e) => setSold({ ...sold, podSetId: e.target.value })}>
          <option value="">Pod set</option>
          {podSets.map((p) => <option key={p.id} value={p.id}>{p.set_number}{p.business_name ? ` · ${p.business_name}` : ''}</option>)}
        </select>
        <select className={input} value={sold.memberId} onChange={(e) => setSold({ ...sold, memberId: e.target.value })}>
          <option value="">No seller (remove tag)</option>
          {execs.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sold.viaDistributor} onChange={(e) => setSold({ ...sold, viaDistributor: e.target.checked })} /> Sold through a distributor</label>
        <button className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold">Save tag</button>
      </form>
      <form onSubmit={hardware} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        <h3 className="font-semibold text-slate-900 flex items-center gap-2"><Banknote className="w-4 h-4" /> Record a pod sale (hardware commission)</h3>
        <p className="text-xs text-slate-500">Enter the profit on the pod model sold. The reference is the BIDUA order number, so a repeat entry is ignored. It is paid after the 30 day refund window.</p>
        <select required className={input} value={hw.memberId} onChange={(e) => setHw({ ...hw, memberId: e.target.value })}>
          <option value="">Seller (field executive)</option>
          {execs.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <input required className={input} placeholder="BIDUA order number" value={hw.ref} onChange={(e) => setHw({ ...hw, ref: e.target.value })} />
        <input required type="number" min="1" className={input} placeholder="Profit on this sale (₹)" value={hw.profit} onChange={(e) => setHw({ ...hw, profit: e.target.value })} />
        <select className={input} value={hw.podSetId} onChange={(e) => setHw({ ...hw, podSetId: e.target.value })}>
          <option value="">Pod set (optional)</option>
          {podSets.map((p) => <option key={p.id} value={p.id}>{p.set_number}</option>)}
        </select>
        <button className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold">Add commission</button>
      </form>
    </div>
  );
}

function MemberModal({ members, onClose, onSaved }: { members: Member[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: '', phone: '', role: 'executive', parentId: '' });
  const [err, setErr] = useState('');
  const parents = members.filter((m) => m.active && m.role === PARENT_ROLE[f.role]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await api.post<{ success: boolean; message?: string }>('/api/v1/admin/team/members', { name: f.name, phone: f.phone, role: f.role, parentId: f.role === 'leader' ? null : f.parentId || null });
    if (r.error || r.data?.success === false) return setErr(r.data?.message || r.error || 'Failed');
    onSaved();
  }
  return (
    <Modal title="Add team member" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <input required className={input} placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input required className={input} placeholder="Mobile number (they must have signed in once)" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <select className={input} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value, parentId: '' })}>
          {Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {f.role !== 'leader' && (
          <select required className={input} value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}>
            <option value="">Reports to ({ROLE_LABEL[PARENT_ROLE[f.role]]})</option>
            {parents.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        {err && <p className="text-xs text-red-600">{err}</p>}
        <button className="w-full px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold">Add member</button>
      </form>
    </Modal>
  );
}

function BankModal({ member, onClose, onSaved }: { member: Member; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ holderName: '', bankName: '', ifsc: '', accountNumber: '' });
  const [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await api.put<{ success: boolean; message?: string }>(`/api/v1/admin/team/members/${member.id}/bank`, f);
    if (r.error || r.data?.success === false) return setErr(r.data?.message || r.error || 'Failed');
    onSaved();
  }
  return (
    <Modal title={`Bank details: ${member.name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <p className="text-xs text-slate-500">Enter from the signed member form. Saving resets verification, so check it and mark verified before the first payout.</p>
        <input required className={input} placeholder="Account holder name" value={f.holderName} onChange={(e) => setF({ ...f, holderName: e.target.value })} />
        <input required className={input} placeholder="Bank name" value={f.bankName} onChange={(e) => setF({ ...f, bankName: e.target.value })} />
        <input required className={input} placeholder="IFSC" value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value })} />
        <input required className={input} placeholder="Account number" value={f.accountNumber} onChange={(e) => setF({ ...f, accountNumber: e.target.value })} />
        {err && <p className="text-xs text-red-600">{err}</p>}
        <button className="w-full px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold">Save bank details</button>
      </form>
    </Modal>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-slate-900">{title}</h3><button onClick={onClose} aria-label="Close"><X className="w-5 h-5" /></button></div>
        {children}
      </div>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="bg-white border border-gray-200 rounded-2xl p-4"><div className="text-xs text-slate-500">{label}</div><div className="text-xl font-bold text-slate-900 mt-1">{value}</div></div>;
}
function Spinner() { return <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" /></div>; }
function Table({ heads, children }: { heads: string[]; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
      <table className="w-full text-left"><thead><tr className="bg-gray-50">{heads.map((h, i) => <th key={i} className="px-4 py-3 text-xs font-medium text-slate-400">{h}</th>)}</tr></thead><tbody>{children}</tbody></table>
    </div>
  );
}
