'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Ban, CheckCircle2, LayoutGrid, Copy } from 'lucide-react';
import PortalShell from '../_lib/PortalShell';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { getMyHotel } from '../_lib/api';
import HallCanvas, { type CanvasHall } from './HallCanvas';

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

  const load = useCallback(async (id: string) => {
    const a = new Date();
    const b = new Date(a.getTime() + 3600000);
    const r = await api.get<any>(`/api/v1/hotels/${id}/layout?checkIn=${encodeURIComponent(a.toISOString())}&checkOut=${encodeURIComponent(b.toISOString())}`);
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
    if (r.data?.success) { await load(hotelId); setTimeout(() => document.getElementById('step-3')?.scrollIntoView({ behavior: 'smooth' }), 150); }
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

  if (loading) return <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>;

  const input = 'w-full min-h-[44px] rounded-xl border border-gray-300 px-3 text-[15px]';
  const canvasHall: CanvasHall | null = hallHere ? { widthMm: hallHere.widthMm, depthMm: hallHere.depthMm, ceilingMm: hallHere.ceilingMm, entrySide: hallHere.entrySide || 'bottom', objects: hallHere.objects || [] } : null;
  const otherFloorsWithHall = floors.filter((g) => g !== fl && (halls[String(g)] || legacy));
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[28px] leading-tight flex items-center gap-2"><LayoutGrid className="w-6 h-6 text-primary-600" /> Hall layout</h1>
        <p className="text-[15px] text-slate-500 mt-1">Each floor has its own plan. Set the floor size, add your pods, then drag every pod to where it stands. Turn pods vertical or horizontal, and check the 3D view. Guests see the same plan in 2D and 3D when they book.</p>
        {msg && <p className="mt-2 text-[14px] text-emerald-700 inline-flex items-center gap-1" role="status"><CheckCircle2 className="w-4 h-4" />{msg}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Floor">
        <div className="inline-flex bg-gray-100 rounded-xl p-1">
          {floors.map((f) => (
            <button key={f} role="tab" aria-selected={fl === f} onClick={() => setFl(f)} className={cn('min-h-[40px] px-4 rounded-lg text-[14px] font-semibold', fl === f ? 'bg-primary-600 text-white' : 'text-slate-600')}>
              {f === 0 ? 'Ground' : `Floor ${f}`}
            </button>
          ))}
        </div>
        <button onClick={addFloor} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-gray-300 bg-white text-[14px] font-semibold"><Plus className="w-4 h-4" /> Add floor</button>
        {!savedHere && otherFloorsWithHall.length > 0 && (
          <label className="text-[13px] inline-flex items-center gap-2 ml-auto"><Copy className="w-4 h-4" /> Copy size and fixtures from
            <select className="min-h-[40px] rounded-lg border border-gray-300 px-2" value="" onChange={(e) => e.target.value !== '' && copyFrom(Number(e.target.value))}>
              <option value="">choose floor</option>
              {otherFloorsWithHall.map((g) => <option key={g} value={g}>Floor {g}</option>)}
            </select>
          </label>
        )}
      </div>

      <nav className="flex flex-wrap gap-2 text-[14px]" aria-label="Steps">
        <a href="#step-1" className={cn('px-3 py-1.5 rounded-full border font-semibold', savedHere ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-primary-600 border-primary-600 text-white')}>1. Floor size {savedHere ? '(done)' : ''}</a>
        <a href="#step-2" className={cn('px-3 py-1.5 rounded-full border font-semibold', seatsHere.length ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-gray-300 text-slate-700')}>2. Pods ({seatsHere.length})</a>
        <a href="#step-3" className={cn('px-3 py-1.5 rounded-full border font-semibold', hallHere && seatsHere.length ? 'bg-primary-600 border-primary-600 text-white' : 'bg-white border-gray-300 text-slate-400')}>3. Place pods, 2D and 3D</a>
      </nav>

      <section id="step-1" className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-24">
        <h2 className="text-base font-semibold mb-3">Step 1. Size of floor {fl}</h2>
        <div className="grid grid-cols-3 gap-3 max-w-xl">
          <label className="text-[14px]">Width (m)<input className={input} placeholder="for example 10" inputMode="decimal" value={wM} onChange={(e) => setWM(e.target.value)} /></label>
          <label className="text-[14px]">Depth (m)<input className={input} placeholder="for example 8" inputMode="decimal" value={dM} onChange={(e) => setDM(e.target.value)} /></label>
          <label className="text-[14px]">Ceiling (m)<input className={input} inputMode="decimal" value={cM} onChange={(e) => setCM(e.target.value)} /></label>
          <label className="text-[14px] col-span-3 sm:col-span-1">Entrance side
            <select className={input} value={entry} onChange={(e) => setEntry(e.target.value)}>
              <option value="bottom">Bottom</option><option value="top">Top</option><option value="left">Left</option><option value="right">Right</option>
            </select></label>
        </div>
        {!savedHere && legacy && <p className="text-[13px] text-slate-500 mt-2">Floor {fl} uses the earlier shared size until you save it here.</p>}
        <button onClick={saveHall} className="mt-3 min-h-[44px] px-5 rounded-xl border border-primary-600 text-primary-700 font-semibold">Save floor {fl} size</button>
      </section>

      <section id="step-2" className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-24">
        <h2 className="text-base font-semibold mb-3">Step 2. Add pods to floor {fl}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <label className="text-[14px]">Row name<input className={input} value={row} maxLength={4} onChange={(e) => setRow(e.target.value.toUpperCase())} /></label>
          <label className="text-[14px]">Number of pods<input className={input} type="number" min={1} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
          <label className="text-[14px]">Pod style
            <select className={input} value={decks} onChange={(e) => setDecks(e.target.value as any)}>
              <option value="both">Double-deck (upper pod over lower pod)</option><option value="lower">Mono-layer (one capsule)</option><option value="upper">Upper pod only</option>
            </select></label>
          <label className="text-[14px]">Pod type
            <select className={input} value={podType} onChange={(e) => setPodType(e.target.value as any)}>
              <option value="single">Single (1.14 m wide)</option><option value="double">Double (1.58 m wide)</option><option value="king">King (1.95 m wide)</option>
            </select></label>
          <label className="text-[14px]">Price per hour (₹)<input className={input} type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
          <label className="text-[14px] flex items-end gap-2 min-h-[44px]"><input type="checkbox" checked={womenOnly} onChange={(e) => setWomenOnly(e.target.checked)} /> Women only</label>
          <div className="flex items-end md:col-span-2"><button onClick={generate} disabled={busy || !row || count < 1} className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create row on floor {fl}</button></div>
        </div>
        <p className="text-[13px] text-slate-500 mt-2">A double-deck set is 2 pods stacked on one spot, named for example {row || 'A'}1-U (upper) and {row || 'A'}1-L (lower). A mono-layer pod is a single capsule, named {row || 'A'}1-L. If the row already has pods, new ones continue after the last.</p>
      </section>

      <section id="step-3" className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-24">
        <h2 className="text-base font-semibold mb-3">Step 3. Place pods on floor {fl}</h2>
        {!canvasHall ? <p className="text-[15px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-4">The plan is locked. Enter the width and depth of floor {fl} in step 1 and press <b>Save floor {fl} size</b>. The plan is then drawn to that exact size.</p>
          : seatsHere.length === 0 ? <p className="text-[15px] text-slate-500">Add pods to floor {fl} in step 2, then place them here.</p>
          : <HallCanvas key={fl} seats={seatsHere} hall={canvasHall} floor={fl} saving={savingLayout} onSave={saveLayout} />}
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-base font-semibold">Your pods ({seats.length})</h2>
          <div className="inline-flex bg-gray-100 rounded-xl p-1">
            {(['lower', 'upper'] as const).map((d) => (
              <button key={d} onClick={() => setDeck(d)} className={cn('min-h-[40px] px-4 rounded-lg text-[14px] font-semibold', deck === d ? 'bg-primary-600 text-white' : 'text-slate-600')}>{d === 'lower' ? 'Lower bunks' : 'Upper bunks'}</button>
            ))}
          </div>
        </div>
        {seats.length === 0 && <p className="text-[15px] text-slate-500">No pods yet. Create your first row above.</p>}
        <div className="space-y-2 overflow-x-auto">
          {rows.map(({ k, list }) => (
            <div key={k} className="flex items-center gap-2">
              <span className="w-16 text-[13px] font-semibold text-slate-500 shrink-0">Floor {k.split(' ')[0]} · {k.split(' ')[1]}</span>
              {list.map((s) => (
                <button key={s.id} onClick={() => toggleBlock(s)} title={s.status === 'blocked' ? 'Tap to open for booking' : 'Tap to block (maintenance)'}
                  className={cn('shrink-0 w-14 h-14 rounded-lg border-2 text-[13px] font-bold flex flex-col items-center justify-center',
                    s.status === 'available' && 'border-primary-600 text-primary-700 bg-white',
                    s.status === 'booked' && 'border-red-300 bg-red-50 text-red-700',
                    s.status === 'held' && 'border-amber-400 bg-amber-50 text-amber-800',
                    s.status === 'blocked' && 'border-gray-300 bg-gray-100 text-gray-500')}>
                  {s.label.replace(/-[UL]$/, '')}
                  {s.status === 'blocked' && <Ban className="w-3 h-3" />}
                  {s.tag === 'women_only' && <span className="text-[9px] font-normal">Women</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
        {seats.length > 0 && <p className="text-[13px] text-slate-500 mt-3">Tap a pod to block it for maintenance, tap again to open it. Booked pods cannot be blocked.</p>}
      </section>
    </div>
  );
}
