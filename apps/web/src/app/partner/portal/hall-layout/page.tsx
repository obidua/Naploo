'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2, Plus, Ban, CheckCircle2, LayoutGrid, Copy, ArrowLeft } from 'lucide-react';
import PortalShell from '../_lib/PortalShell';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { getMyHotel } from '../_lib/api';
import HallCanvas, { type CanvasHall } from './HallCanvas';
import { applyPodSizes, STD_POD_SIZES, type PodSizes } from '@/lib/hallCatalog';

interface Seat {
  id: string; row: string; col: number | null; deck: 'upper' | 'lower'; label: string;
  podType: string; tag?: string | null; hourlyRate: number; floor: number;
  status: 'available' | 'booked' | 'held' | 'blocked';
}
type HallRow = { widthMm: number; depthMm: number; ceilingMm: number; entrySide: string; objects: any[] };

export default function HallLayoutPage() {
  return <PortalShell><Body /></PortalShell>;
}

function Body() {
  const [hotelId, setHotelId] = useState<string>('');
  const [seats, setSeats] = useState<Seat[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [deck, setDeck] = useState<'lower' | 'upper'>('lower');
  const [ltab, setLtab] = useState<'size' | 'pods' | 'list'>('size');
  const [tabSet, setTabSet] = useState(false);

  // every floor has its own hall; `legacy` is the single plan older properties saved before floors existed
  const [halls, setHalls] = useState<Record<string, HallRow>>({});
  const [legacy, setLegacy] = useState<HallRow | null>(null);
  const [fl, setFl] = useState(1);
  const [extraFloors, setExtraFloors] = useState<number[]>([]);

  // quick-generate form
  const [row, setRow] = useState('A');
  const [count, setCount] = useState(10);
  const [decks, setDecks] = useState<'both' | 'lower' | 'upper'>('both');
  const [podType, setPodType] = useState<'single' | 'double' | 'king'>('single');
  const [rate, setRate] = useState(150);
  const [womenOnly, setWomenOnly] = useState(false);

  // hall size of the chosen floor (metres)
  const [wM, setWM] = useState('');
  const [dM, setDM] = useState('');
  const [cM, setCM] = useState('3');
  const [entry, setEntry] = useState('bottom');
  const [savingLayout, setSavingLayout] = useState(false);

  // real pod sizes of this hotel (mm); pods come from different makers
  const [allow13, setAllow13] = useState(false);
  async function toggle13(v: boolean) {
    setAllow13(v);
    const r = await api.put<any>('/api/v1/hotels/me/numbering', { allow13: v });
    if (r.error || !r.data?.success) { setAllow13(!v); flash(r.error || r.data?.message || 'Could not save'); }
  }
  const [sizes, setSizes] = useState<PodSizes>(STD_POD_SIZES);
  const setSize = (k: keyof PodSizes, f: 'lengthMm' | 'widthMm', v: string) =>
    setSizes((s) => ({ ...s, [k]: { ...s[k], [f]: Number(v.replace(/\D/g, '')) || 0 } }));
  async function saveSizes() {
    const r = await api.put<any>('/api/v1/hotels/me/pod-sizes', sizes);
    if (r.error || !r.data?.success) return flash(r.error || r.data?.message || 'Could not save the pod sizes');
    applyPodSizes(r.data.podSizes);
    flash('Pod sizes saved. Check the plan: pods now take their real space.');
    await load(hotelId);
  }

  const load = useCallback(async (id: string) => {
    const a = new Date();
    const b = new Date(a.getTime() + 3600000);
    const r = await api.get<any>(`/api/v1/hotels/${id}/layout?checkIn=${encodeURIComponent(a.toISOString())}&checkOut=${encodeURIComponent(b.toISOString())}`);
    applyPodSizes(r.data?.podSizes);
    setSizes(r.data?.podSizes || STD_POD_SIZES);
    setAllow13(r.data?.numbering?.allow13 === true);
    setSeats(r.data?.pods || []);
    setHalls(r.data?.halls || {});
    setLegacy(r.data?.hall || null);
  }, []);

  useEffect(() => {
    (async () => {
      const h = await getMyHotel();
      if (h?.id) { setHotelId(h.id); await load(h.id); }
      setLoading(false);
    })();
  }, [load]);

  const floors = useMemo(() => {
    const set = new Set<number>([1, ...seats.map((s) => s.floor), ...Object.keys(halls).map(Number), ...extraFloors]);
    return [...set].filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  }, [seats, halls, extraFloors]);

  // the hall of the chosen floor. A floor nobody has saved yet starts from the older shared plan.
  const savedHere = halls[String(fl)] || null;
  const hallHere: HallRow | null = savedHere || legacy;
  const seatsHere = useMemo(() => seats.filter((s) => s.floor === fl), [seats, fl]);

  useEffect(() => {
    const h = hallHere;
    if (h) { setWM(String(h.widthMm / 1000)); setDM(String(h.depthMm / 1000)); setCM(String((h.ceilingMm || 3000) / 1000)); setEntry(h.entrySide || 'bottom'); }
    else { setWM(''); setDM(''); setCM('3'); setEntry('bottom'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fl, savedHere, legacy]);

  useEffect(() => {
    if (loading || tabSet) return;
    setTabSet(true);
    if (hallHere) setLtab('pods');
  }, [loading, tabSet, hallHere]);

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };

  async function generate() {
    setBusy(true);
    const r = await api.post<any>('/api/v1/hotels/me/layout/generate', {
      row, count, decks, podType, floor: fl, hourlyRate: rate, tag: womenOnly ? 'women_only' : undefined,
    });
    setBusy(false);
    if (r.error || !r.data?.success) return flash(r.error || r.data?.message || 'Could not create the row');
    flash(`Created ${r.data.created} pods on floor ${fl} (${r.data.first} to ${r.data.last})`);
    await load(hotelId);
  }

  async function toggleBlock(s: Seat) {
    if (s.status === 'booked' || s.status === 'held') return flash('This pod has a booking right now. Block it after the booking ends.');
    const r = await api.patch<any>(`/api/v1/hotels/me/pods/${s.id}/seat`, { blocked: s.status !== 'blocked' });
    if (r.error || !r.data?.success) return flash(r.error || r.data?.message || 'Could not update the pod');
    await load(hotelId);
  }

  // pods of floor g that the older shared plan placed, so they keep their spot when floors are saved one by one
  const legacyObjectsFor = (g: number) => {
    if (!legacy) return [];
    const ids = new Set(seats.filter((s) => s.floor === g).map((s) => s.id));
    return (legacy.objects || []).filter((o: any) => (o.kind === 'pod' ? ids.has(o.refId) : o.floor == null || o.floor === 0));
  };

  // Save the other floors that still depend on the older shared plan, so saving this floor never loses their pod positions.
  async function keepOtherFloors() {
    if (!legacy) return;
    for (const g of floors) {
      if (g === fl || halls[String(g)]) continue;
      const objs = legacyObjectsFor(g);
      if (!objs.length) continue;
      await api.put<any>('/api/v1/hotels/me/hall', { floor: g, widthMm: legacy.widthMm, depthMm: legacy.depthMm, ceilingMm: legacy.ceilingMm || 3000, entrySide: legacy.entrySide || 'bottom', objects: objs });
    }
  }

  async function saveHall() {
    const w = Math.round(Number(wM) * 1000), d = Math.round(Number(dM) * 1000), c = Math.round(Number(cM) * 1000);
    if (!(w >= 2000 && d >= 2000)) return flash('Enter the hall width and depth in metres (at least 2 m).');
    await keepOtherFloors();
    const objects = savedHere ? savedHere.objects || [] : legacyObjectsFor(fl);
    const r = await api.put<any>('/api/v1/hotels/me/hall', { floor: fl, widthMm: w, depthMm: d, ceilingMm: c, entrySide: entry, objects });
    flash(r.data?.success ? `Floor ${fl} size saved` : r.error || r.data?.message || 'Could not save the hall size');
    if (r.data?.success) { await load(hotelId); setLtab('pods'); }
  }

  async function saveLayout(objects: any[]) {
    if (!hallHere) return;
    setSavingLayout(true);
    await keepOtherFloors();
    const r = await api.put<any>('/api/v1/hotels/me/hall', { floor: fl, widthMm: hallHere.widthMm, depthMm: hallHere.depthMm, ceilingMm: Math.round(Number(cM) * 1000) || hallHere.ceilingMm || 3000, entrySide: hallHere.entrySide, objects });
    setSavingLayout(false);
    flash(r.data?.success ? `Floor ${fl} saved. Guests now see the pods where you placed them, in 2D and 3D.` : r.error || r.data?.message || 'Could not save the layout');
    if (r.data?.success) await load(hotelId);
  }

  // new floor starts with the same walls, entrance and stairs as another floor
  async function copyFrom(g: number) {
    const src = halls[String(g)] || legacy;
    if (!src) return flash('That floor has no size saved yet.');
    const keep = (src.objects || []).filter((o: any) => o.kind !== 'pod' && (o.floor == null || o.floor === 0 || o.floor === g)).map((o: any) => ({ ...o, floor: fl }));
    const r = await api.put<any>('/api/v1/hotels/me/hall', { floor: fl, widthMm: src.widthMm, depthMm: src.depthMm, ceilingMm: src.ceilingMm || 3000, entrySide: src.entrySide || 'bottom', objects: keep });
    flash(r.data?.success ? `Floor ${fl} now has the same size and fixtures as floor ${g}` : r.error || r.data?.message || 'Could not copy');
    if (r.data?.success) await load(hotelId);
  }

  function addFloor() {
    const next = Math.max(...floors, 0) + 1;
    setExtraFloors((f) => [...f, next]);
    setFl(next);
  }

  const rows = useMemo(() => {
    const map = new Map<string, Seat[]>();
    for (const s of seats) if (s.deck === deck) map.set(`${s.floor} ${s.row}`, [...(map.get(`${s.floor} ${s.row}`) || []), s]);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
      .map(([k, list]) => ({ k, list: list.sort((a, b) => (a.col ?? 0) - (b.col ?? 0)) }));
  }, [seats, deck]);

  if (loading) return (
    <div className="fixed inset-x-0 bottom-0 top-[60px] z-30 bg-[#f6f4ee] flex flex-col items-center justify-center gap-3" role="status">
      <Loader2 className="w-7 h-7 animate-spin text-primary-600" />
      <p className="text-[14px] text-slate-600">Loading your hall layout</p>
    </div>
  );

  const input = 'w-full min-h-[42px] rounded-xl border border-gray-300 px-3 text-[14px]';
  const canvasHall: CanvasHall | null = hallHere ? { widthMm: hallHere.widthMm, depthMm: hallHere.depthMm, ceilingMm: hallHere.ceilingMm, entrySide: hallHere.entrySide || 'bottom', objects: hallHere.objects || [] } : null;
  const otherFloorsWithHall = floors.filter((g) => g !== fl && (halls[String(g)] || legacy));
  const tabBtn = (id: 'size' | 'pods' | 'list', label: string) => (
    <button role="tab" aria-selected={ltab === id} onClick={() => setLtab(id)}
      className={cn('flex-1 min-h-[40px] px-2 rounded-lg text-[13px] font-semibold', ltab === id ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-gray-100')}>{label}</button>
  );

  return (
    // One screen: the workbench sits under the portal header and fills the rest, so nothing needs scrolling.
    <div className="fixed inset-x-0 bottom-0 top-[60px] z-30 bg-[#f6f4ee] flex flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 bg-white border-b border-gray-200">
        <Link href="/partner/portal" className="inline-flex items-center gap-1 text-[14px] font-semibold text-slate-600 hover:text-primary-700"><ArrowLeft className="w-4 h-4" /> Portal</Link>
        <h1 className="text-[18px] font-semibold flex items-center gap-2 m-0"><LayoutGrid className="w-5 h-5 text-primary-600" /> Hall layout</h1>
        <div className="inline-flex bg-gray-100 rounded-xl p-1" role="tablist" aria-label="Floor">
          {floors.map((f) => (
            <button key={f} role="tab" aria-selected={fl === f} onClick={() => setFl(f)} className={cn('min-h-[34px] px-3 rounded-lg text-[14px] font-semibold', fl === f ? 'bg-primary-600 text-white' : 'text-slate-600')}>
              {f === 0 ? 'Ground' : `Floor ${f}`}
            </button>
          ))}
        </div>
        <button onClick={addFloor} className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-gray-300 bg-white text-[14px] font-semibold"><Plus className="w-4 h-4" /> Add floor</button>
        {!savedHere && otherFloorsWithHall.length > 0 && (
          <label className="text-[13px] inline-flex items-center gap-2"><Copy className="w-4 h-4" /> Copy from
            <select className="min-h-[36px] rounded-lg border border-gray-300 px-2" value="" onChange={(e) => e.target.value !== '' && copyFrom(Number(e.target.value))}>
              <option value="">choose floor</option>
              {otherFloorsWithHall.map((g) => <option key={g} value={g}>Floor {g}</option>)}
            </select>
          </label>
        )}
        {msg && <p className="text-[13px] text-emerald-700 inline-flex items-center gap-1 m-0 ml-auto" role="status"><CheckCircle2 className="w-4 h-4" />{msg}</p>}
      </div>

      <div className="grid flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lg:grid-cols-[300px_minmax(0,1fr)_340px]">
        {/* left: set up the floor */}
        <aside className="bg-white border-b lg:border-b-0 lg:border-r border-gray-200 lg:h-full lg:min-h-0 lg:overflow-y-auto p-3 space-y-3">
          <div className="sticky top-0 z-10 -mx-3 -mt-3 px-3 pt-3 pb-2 bg-white">
          <div className="flex gap-1 bg-gray-100 rounded-xl p-1" role="tablist" aria-label="Set up">
            {tabBtn('size', savedHere ? 'Size' : 'Size (start)')}
            {tabBtn('pods', `Pods (${seatsHere.length})`)}
            {tabBtn('list', 'Block')}
          </div>
          </div>

          {ltab === 'size' && (
            <div>
              <p className="text-[14px] font-semibold mb-2">Size of floor {fl}</p>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[13px]">Width (m)<input className={input} placeholder="10" inputMode="decimal" value={wM} onChange={(e) => setWM(e.target.value)} /></label>
                <label className="text-[13px]">Depth (m)<input className={input} placeholder="8" inputMode="decimal" value={dM} onChange={(e) => setDM(e.target.value)} /></label>
                <label className="text-[13px]">Ceiling (m)<input className={input} inputMode="decimal" value={cM} onChange={(e) => setCM(e.target.value)} /></label>
              </div>
              <label className="text-[13px] block mt-2">Entrance side
                <select className={input} value={entry} onChange={(e) => setEntry(e.target.value)}>
                  <option value="bottom">Bottom</option><option value="top">Top</option><option value="left">Left</option><option value="right">Right</option>
                </select></label>
              {!savedHere && legacy && <p className="text-[12px] text-slate-500 mt-2">Floor {fl} uses the earlier shared size until you save it here.</p>}
              <button onClick={saveHall} className="mt-3 w-full min-h-[42px] px-4 rounded-xl border border-primary-600 text-primary-700 font-semibold">Save floor {fl} size</button>
              <p className="text-[12px] text-slate-500 mt-2">The plan is drawn to this exact size. Next, add pods in the Pods tab.</p>

              <div className="mt-4 pt-3 border-t border-slate-200">
                <p className="text-[14px] font-semibold mb-1">Your pod sizes (mm)</p>
                <p className="text-[12px] text-slate-500 mb-2">Enter the real length and width of the pods you bought. The plan and the guest view use exactly this space. Standard sizes are filled in.</p>
                <div className="grid grid-cols-[64px_1fr_1fr] gap-2 items-end">
                  <span />
                  <span className="text-[12px] text-slate-500">Length</span>
                  <span className="text-[12px] text-slate-500">Width</span>
                  {(['single', 'double', 'king'] as const).map((k) => (
                    <div key={k} className="contents">
                      <span className="text-[13px] font-semibold capitalize self-center">{k}</span>
                      <input className={input} inputMode="numeric" aria-label={`${k} pod length in mm`} value={sizes[k].lengthMm || ''} onChange={(e) => setSize(k, 'lengthMm', e.target.value)} />
                      <input className={input} inputMode="numeric" aria-label={`${k} pod width in mm`} value={sizes[k].widthMm || ''} onChange={(e) => setSize(k, 'widthMm', e.target.value)} />
                    </div>
                  ))}
                </div>
                <button onClick={saveSizes} className="mt-3 w-full min-h-[42px] px-4 rounded-xl border border-primary-600 text-primary-700 font-semibold">Save pod sizes</button>
                <p className="text-[12px] text-slate-500 mt-2">Pods already on the plan keep their spot. If a bigger size makes them touch, use Arrange to re-space them.</p>
              </div>
            </div>
          )}

          {ltab === 'pods' && (
            <div>
              <p className="text-[14px] font-semibold mb-2">Add pods to floor {fl}</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[13px]">Row name<input className={input} value={row} maxLength={4} onChange={(e) => setRow(e.target.value.toUpperCase())} /></label>
                <label className="text-[13px]">Number of pods<input className={input} type="number" min={1} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
              </div>
              <label className="text-[13px] block mt-2">Pod style
                <select className={input} value={decks} onChange={(e) => setDecks(e.target.value as any)}>
                  <option value="both">Double-deck (upper over lower)</option><option value="lower">Mono-layer (one capsule)</option><option value="upper">Upper pod only</option>
                </select></label>
              <label className="text-[13px] block mt-2">Pod type
                <select className={input} value={podType} onChange={(e) => setPodType(e.target.value as any)}>
                  {(['single', 'double', 'king'] as const).map((k) => (
                    <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)} ({(sizes[k].widthMm / 1000).toFixed(2)} m wide)</option>
                  ))}
                </select></label>
              <label className="text-[13px] flex items-start gap-2 mt-2">
                <input type="checkbox" className="mt-0.5" checked={allow13} onChange={(e) => toggle13(e.target.checked)} />
                <span>Use the number 13 in pod numbers<span className="block text-[12px] text-slate-500">Off by default: numbering goes A12, A14, because many guests avoid 13. Pods already numbered keep their names.</span></span>
              </label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <label className="text-[13px]">Price per hour (₹)<input className={input} type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
                <label className="text-[13px] flex items-end gap-2 min-h-[42px]"><input type="checkbox" checked={womenOnly} onChange={(e) => setWomenOnly(e.target.checked)} /> Women only</label>
              </div>
              <button onClick={generate} disabled={busy || !row || count < 1} className="mt-3 inline-flex items-center justify-center gap-2 w-full min-h-[42px] rounded-xl bg-primary-600 text-white font-semibold disabled:opacity-60">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create row on floor {fl}</button>
              <p className="text-[12px] text-slate-500 mt-2">A double-deck set is 2 pods on one spot, named {row || 'A'}1-U (upper) and {row || 'A'}1-L (lower). A mono-layer pod is one capsule, named {row || 'A'}1-L. If the row already has pods, new ones continue after the last.</p>
            </div>
          )}

          {ltab === 'list' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[14px] font-semibold">Your pods ({seats.length})</p>
                <div className="inline-flex bg-gray-100 rounded-xl p-1">
                  {(['lower', 'upper'] as const).map((d) => (
                    <button key={d} onClick={() => setDeck(d)} className={cn('min-h-[32px] px-3 rounded-lg text-[13px] font-semibold', deck === d ? 'bg-primary-600 text-white' : 'text-slate-600')}>{d === 'lower' ? 'Lower' : 'Upper'}</button>
                  ))}
                </div>
              </div>
              {seats.length === 0 && <p className="text-[13px] text-slate-500">No pods yet. Create your first row in the Pods tab.</p>}
              <div className="space-y-2">
                {rows.map(({ k, list }) => (
                  <div key={k}>
                    <p className="text-[12px] font-semibold text-slate-500 mb-1">Floor {k.split(' ')[0]} · Row {k.split(' ')[1]}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((s) => (
                        <button key={s.id} onClick={() => toggleBlock(s)} title={s.status === 'blocked' ? 'Tap to open for booking' : 'Tap to block (maintenance)'}
                          className={cn('w-12 h-12 rounded-lg border-2 text-[12px] font-bold flex flex-col items-center justify-center',
                            s.status === 'available' && 'border-primary-600 text-primary-700 bg-white',
                            s.status === 'booked' && 'border-red-300 bg-red-50 text-red-700',
                            s.status === 'held' && 'border-amber-400 bg-amber-50 text-amber-800',
                            s.status === 'blocked' && 'border-gray-300 bg-gray-100 text-gray-500')}>
                          {s.label.replace(/-[UL]$/, '')}
                          {s.status === 'blocked' && <Ban className="w-3 h-3" />}
                          {s.tag === 'women_only' && <span className="text-[8px] font-normal">Women</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {seats.length > 0 && <p className="text-[12px] text-slate-500 mt-3">Tap a pod to block it for maintenance, tap again to open it. Booked pods cannot be blocked.</p>}
            </div>
          )}
        </aside>

        {canvasHall && seatsHere.length > 0 ? (
          <HallCanvas key={fl} seats={seatsHere} hall={canvasHall} floor={fl} saving={savingLayout} onSave={saveLayout} />
        ) : (
          <>
            <div className="flex items-center justify-center p-6">
              <p className="text-[15px] max-w-md text-center text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
                {!canvasHall
                  ? <>The plan is locked. Open the <b>Size</b> tab, enter the width and depth of floor {fl} and press <b>Save floor {fl} size</b>. The plan is then drawn to that exact size.</>
                  : <>Open the <b>Pods</b> tab and create a row of pods for floor {fl}. Then place them here.</>}
              </p>
            </div>
            <aside className="hidden lg:block border-l border-gray-200 bg-white" />
          </>
        )}
      </div>
    </div>
  );
}
