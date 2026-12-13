'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, Trash2, Wand2, Save, Loader2, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CanvasSeat {
  id: string; row: string; col: number | null; deck: 'upper' | 'lower'; label: string;
  podType: string; floor: number; status: string;
}
export interface CanvasHall { widthMm: number; depthMm: number; entrySide: string; objects: any[] }

// Real pod footprints (mm). Same numbers the 3D view uses.
const POD_LEN = 2060;
const POD_W: Record<string, number> = { single: 1140, double: 1580, king: 1950 };
const SNAP = 50;
const BACK_GAP = 100; // space between two pods standing back to back

// Things other than pods that a hall has. Sizes are typical, in mm.
const AMENITIES: { kind: string; name: string; w: number; l: number }[] = [
  { kind: 'reception', name: 'Reception', w: 2000, l: 800 },
  { kind: 'washroom', name: 'Washroom', w: 1800, l: 1500 },
  { kind: 'locker', name: 'Lockers', w: 1500, l: 500 },
  { kind: 'stairs', name: 'Stairs', w: 1200, l: 2400 },
  { kind: 'door', name: 'Door', w: 1000, l: 200 },
];

type Item = { key: string; kind: string; name: string; w: number; l: number; floor: number; seats: CanvasSeat[] };
type Pos = { x: number; y: number; rot: 0 | 90 };
type Snapshot = { placed: Record<string, Pos>; extras: Record<string, Item> };
type Strategy = 'double' | 'single' | 'turned';

const snap = (v: number) => Math.round(v / SNAP) * SNAP;
const POD = 'pod';

export default function HallCanvas({ seats, hall, saving, onSave }: { seats: CanvasSeat[]; hall: CanvasHall; saving: boolean; onSave: (objects: any[]) => void }) {
  const W = hall.widthMm, D = hall.depthMm;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(760);
  const [floor, setFloor] = useState<number>(seats[0]?.floor ?? 1);
  const [placed, setPlaced] = useState<Record<string, Pos>>({});
  const [extras, setExtras] = useState<Record<string, Item>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ key: string; cx: number; cy: number; dx: number; dy: number; fromTray: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [aisle, setAisle] = useState(1200);
  const [gap, setGap] = useState(500);
  const [note, setNote] = useState('');
  const history = useRef<Snapshot[]>([]);
  const stateRef = useRef<Snapshot>({ placed: {}, extras: {} });
  stateRef.current = { placed, extras };

  // one pod item = the upper and lower bunk that share a footprint
  const podItems: Item[] = useMemo(() => {
    const m = new Map<string, Item>();
    for (const s of seats) {
      const key = s.col != null ? `${s.floor}|${s.row}|${s.col}` : `${s.floor}|${s.row}|id:${s.id}`;
      const w = POD_W[s.podType] || POD_W.single;
      const cur = m.get(key);
      if (cur) { cur.seats.push(s); cur.w = Math.max(cur.w, w); }
      else m.set(key, { key, kind: POD, floor: s.floor, name: `${s.row}${s.col ?? ''}`, w, l: POD_LEN, seats: [s] });
    }
    return [...m.values()].sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [seats]);

  const items: Item[] = useMemo(() => [...podItems, ...Object.values(extras)], [podItems, extras]);
  const itemOf = useCallback((key: string) => items.find((i) => i.key === key), [items]);
  const onFloor = useCallback((i: Item) => i.kind !== POD || i.floor === floor, [floor]);

  // load saved positions and amenities
  useEffect(() => {
    const byPod = new Map<string, any>();
    const ex: Record<string, Item> = {};
    const pos: Record<string, Pos> = {};
    for (const o of hall.objects || []) {
      if (o.kind === POD && o.refId) byPod.set(o.refId, o);
      else if (AMENITIES.some((a) => a.kind === o.kind) && o.id) {
        const key = `am-${o.id}`;
        ex[key] = { key, kind: o.kind, name: o.label || o.kind, w: o.wMm, l: o.dMm, floor: 0, seats: [] };
        pos[key] = { x: o.x, y: o.y, rot: o.rotation === 90 || o.rotation === 270 ? 90 : 0 };
      }
    }
    for (const it of podItems) {
      const o = it.seats.map((s) => byPod.get(s.id)).find(Boolean);
      if (o) pos[it.key] = { x: o.x, y: o.y, rot: o.rotation === 90 || o.rotation === 270 ? 90 : 0 };
    }
    setPlaced(pos);
    setExtras(ex);
    setDirty(false);
    history.current = [];
  }, [podItems, hall]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCw(Math.max(280, el.clientWidth)));
    ro.observe(el);
    setCw(Math.max(280, el.clientWidth));
    return () => ro.disconnect();
  }, []);

  const scale = cw / W;
  const ch = D * scale;
  const floors = [...new Set(podItems.map((s) => s.floor))];
  const dims = (it: Item, p: Pos) => (p.rot === 90 ? { w: it.l, l: it.w } : { w: it.w, l: it.l });

  const remember = () => {
    history.current.push({ placed: { ...stateRef.current.placed }, extras: { ...stateRef.current.extras } });
    if (history.current.length > 50) history.current.shift();
  };
  const undo = useCallback(() => {
    const prev = history.current.pop();
    if (!prev) return;
    setPlaced(prev.placed);
    setExtras(prev.extras);
    setDirty(true);
  }, []);

  const overlaps = useMemo(() => {
    const bad = new Set<string>();
    const list = items.filter((i) => onFloor(i) && placed[i.key]);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.kind === 'door' || b.kind === 'door') continue;
        const pa = placed[a.key], pb = placed[b.key];
        const da = dims(a, pa), db = dims(b, pb);
        if (pa.x < pb.x + db.w && pa.x + da.w > pb.x && pa.y < pb.y + db.l && pa.y + da.l > pb.y) { bad.add(a.key); bad.add(b.key); }
      }
    }
    return bad;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, placed, floor]);

  function toMm(cx: number, cy: number) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: (cx - r.left) / scale, y: (cy - r.top) / scale };
  }

  function startDrag(e: React.PointerEvent, it: Item, fromTray: boolean) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelected(it.key);
    remember();
    if (fromTray) setDrag({ key: it.key, cx: e.clientX, cy: e.clientY, dx: it.w / 2, dy: it.l / 2, fromTray });
    else {
      const p = toMm(e.clientX, e.clientY);
      const pos = placed[it.key];
      setDrag({ key: it.key, cx: e.clientX, cy: e.clientY, dx: p.x - pos.x, dy: p.y - pos.y, fromTray });
    }
  }

  function moveDrag(e: React.PointerEvent) {
    if (!drag) return;
    const it = itemOf(drag.key);
    if (!it) return;
    setDrag({ ...drag, cx: e.clientX, cy: e.clientY });
    if (!drag.fromTray) {
      const p = toMm(e.clientX, e.clientY);
      const cur = placed[it.key];
      const d = dims(it, cur);
      setPlaced((prev) => ({ ...prev, [it.key]: { ...cur, x: Math.min(W - d.w, Math.max(0, snap(p.x - drag.dx))), y: Math.min(D - d.l, Math.max(0, snap(p.y - drag.dy))) } }));
      setDirty(true);
    }
  }

  function endDrag(e: React.PointerEvent) {
    if (!drag) return;
    const it = itemOf(drag.key);
    if (it && drag.fromTray) {
      const r = canvasRef.current!.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (inside) {
        const p = toMm(e.clientX, e.clientY);
        setPlaced((prev) => ({ ...prev, [it.key]: { x: Math.min(W - it.w, Math.max(0, snap(p.x - it.w / 2))), y: Math.min(D - it.l, Math.max(0, snap(p.y - it.l / 2))), rot: 0 } }));
        setDirty(true);
      } else history.current.pop();
    }
    setDrag(null);
  }

  const rotate = useCallback(() => {
    const { placed: pl } = stateRef.current;
    if (!selected || !pl[selected]) return;
    const it = items.find((i) => i.key === selected);
    if (!it) return;
    remember();
    const cur = pl[selected];
    const rot: 0 | 90 = cur.rot === 0 ? 90 : 0;
    const d = rot === 90 ? { w: it.l, l: it.w } : { w: it.w, l: it.l };
    setPlaced((p) => ({ ...p, [selected]: { rot, x: Math.min(W - d.w, cur.x), y: Math.min(D - d.l, cur.y) } }));
    setDirty(true);
  }, [selected, items, W, D]);

  const remove = useCallback(() => {
    if (!selected) return;
    remember();
    setPlaced((p) => { const n = { ...p }; delete n[selected]; return n; });
    if (selected.startsWith('am-') || selected.startsWith('new-')) setExtras((x) => { const n = { ...x }; delete n[selected]; return n; });
    setSelected(null);
    setDirty(true);
  }, [selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (e.key === 'r' || e.key === 'R') rotate();
      else if (e.key === 'Delete' || e.key === 'Backspace') remove();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, rotate, remove]);

  function addAmenity(a: (typeof AMENITIES)[number]) {
    remember();
    const key = `new-${a.kind}-${Date.now()}`;
    setExtras((x) => ({ ...x, [key]: { key, kind: a.kind, name: a.name, w: a.w, l: a.l, floor: 0, seats: [] } }));
    setPlaced((p) => ({ ...p, [key]: { x: snap(Math.max(0, Math.min(W - a.w, 300))), y: snap(Math.max(0, Math.min(D - a.l, 300))), rot: 0 } }));
    setSelected(key);
    setDirty(true);
  }

  // Fill the hall with this floor's pods using one of three ways of standing them.
  function autoArrange(strategy: Strategy) {
    remember();
    const list = podItems.filter((s) => s.floor === floor);
    const next = { ...placed };
    for (const it of list) delete next[it.key];
    const turned = strategy === 'turned';
    const fp = (it: Item) => (turned ? { w: it.l, l: it.w } : { w: it.w, l: it.l });
    const usableX = gap, usableW = W - gap * 2, usableD = D - gap;
    // amenities already on the plan stay where they are, pods avoid them
    const blocks = Object.keys(extras).filter((k) => next[k]).map((k) => { const d = dims(extras[k], next[k]); return { x: next[k].x, y: next[k].y, w: d.w, l: d.l }; });
    const hits = (x: number, y: number, w: number, l: number) => blocks.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.l && y + l > b.y);
    const bandDepth = Math.max(...list.map((i) => fp(i).l), 0);
    let idx = 0, y = gap, placedCount = 0;
    const fillBand = (by: number, pairAisle: boolean) => {
      let x = usableX;
      while (idx < list.length) {
        const it = list[idx];
        const d = fp(it);
        if (x + d.w > usableX + usableW) break;
        // pods in the lower half of a double band stand on the far side of the aisle
        const py = by;
        if (py + d.l > D - 0 || hits(x, py, d.w, d.l)) { x += SNAP * 2; if (x + d.w > usableX + usableW) break; continue; }
        next[it.key] = { x, y: py, rot: turned ? 90 : 0 };
        x += d.w + 350;
        idx++; placedCount++;
      }
      void pairAisle;
    };
    if (list.length && bandDepth > 0) {
      while (idx < list.length && y + bandDepth <= usableD + gap) {
        const before = idx;
        fillBand(y, false);
        if (strategy === 'double') {
          const y2 = y + bandDepth + aisle; // second row faces the first across a shared aisle
          if (y2 + bandDepth <= usableD + gap) fillBand(y2, true);
          y = y2 + bandDepth + BACK_GAP;
        } else {
          y += bandDepth + aisle;
        }
        if (idx === before) break; // nothing fits any more
      }
    }
    setPlaced(next);
    setDirty(true);
    setNote(placedCount < list.length ? `${list.length - placedCount} pods did not fit in this hall. Make the hall bigger, use a narrower aisle, or place them by hand.` : '');
  }

  function save() {
    const objects: any[] = [];
    for (const it of items) {
      const p = placed[it.key];
      if (!p) continue;
      if (it.kind === POD) {
        for (const s of it.seats) objects.push({ id: `pod-${s.id}`, kind: POD, refId: s.id, x: p.x, y: p.y, rotation: p.rot, wMm: it.w, dMm: it.l, hMm: s.deck === 'upper' ? 1000 : 1050, label: s.label });
      } else {
        objects.push({ id: it.key.replace(/^(am|new)-/, ''), kind: it.kind, refId: null, x: p.x, y: p.y, rotation: p.rot, wMm: it.w, dMm: it.l, hMm: 2400, label: it.name });
      }
    }
    onSave(objects);
  }

  const floorItems = items.filter(onFloor);
  const trayItems = podItems.filter((s) => s.floor === floor && !placed[s.key]);
  const placedPods = podItems.filter((s) => s.floor === floor && placed[s.key]);
  const totalPods = podItems.filter((s) => s.floor === floor).length;
  const podArea = placedPods.reduce((a, s) => a + s.w * s.l, 0);
  const efficiency = Math.round((podArea / (W * D)) * 100);
  const sleepers = placedPods.reduce((a, s) => a + s.seats.length, 0);
  const entry = hall.entrySide;
  const dragItem = drag ? itemOf(drag.key) : null;
  const btn = 'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-gray-300 text-[14px] font-semibold disabled:opacity-40 bg-white';
  const num = 'w-[84px] min-h-[40px] rounded-xl border border-gray-300 px-2 text-[14px]';

  return (
    <div onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {floors.length > 1 && (
          <div className="inline-flex bg-gray-100 rounded-xl p-1">
            {floors.map((f) => (
              <button key={f} onClick={() => setFloor(f)} className={cn('min-h-[40px] px-4 rounded-lg text-[14px] font-semibold', floor === f ? 'bg-primary-600 text-white' : 'text-slate-600')}>Floor {f}</button>
            ))}
          </div>
        )}
        <button onClick={undo} className={btn} title="Undo (Ctrl or Cmd + Z)"><Undo2 className="w-4 h-4" /> Undo</button>
        <button onClick={rotate} disabled={!selected || !placed[selected]} className={btn} title="Press R"><RotateCw className="w-4 h-4" /> Rotate</button>
        <button onClick={remove} disabled={!selected || !placed[selected]} className={btn} title="Press Delete"><Trash2 className="w-4 h-4" /> Take off the plan</button>
        <button onClick={save} disabled={saving || !dirty || overlaps.size > 0} className="ml-auto inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-primary-600 text-white text-[14px] font-semibold disabled:opacity-50">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save layout
        </button>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 mb-3">
        <p className="text-[14px] font-semibold mb-2 flex items-center gap-1.5"><Wand2 className="w-4 h-4" /> Arrange everything for me</p>
        <div className="flex flex-wrap items-end gap-3 mb-2">
          <label className="text-[13px]">Aisle width (mm)<input className={cn(num, 'block')} type="number" min={600} step={100} value={aisle} onChange={(e) => setAisle(Number(e.target.value) || 1200)} /></label>
          <label className="text-[13px]">Gap from walls (mm)<input className={cn(num, 'block')} type="number" min={0} step={100} value={gap} onChange={(e) => setGap(Number(e.target.value) || 0)} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => autoArrange('double')} className={btn}>Two rows, one shared aisle</button>
          <button onClick={() => autoArrange('single')} className={btn}>One row per aisle</button>
          <button onClick={() => autoArrange('turned')} className={btn}>Pods turned sideways</button>
        </div>
        <p className="text-[12px] text-slate-500 mt-2">Shared aisle fits the most pods. One row per aisle is easiest to walk. You can still drag any pod afterwards.</p>
      </div>

      <p className="text-[13px] text-slate-600 mb-2">
        <b>{placedPods.length}</b> of {totalPods} pod stacks placed ({sleepers} beds), floor used by pods {efficiency}%.{' '}
        {overlaps.size > 0 ? <span className="text-red-600 font-semibold">Items in red overlap. Move them apart to save.</span> : 'Drag a pod from the tray onto the hall, then drag it to the exact spot.'}
      </p>
      {note && <p className="text-[13px] text-amber-700 mb-2" role="status">{note}</p>}

      <div ref={wrapRef} className="w-full">
        <div
          ref={canvasRef}
          className="relative rounded-lg border-2 border-slate-400 bg-[#faf8f2] touch-none select-none overflow-hidden"
          style={{
            width: cw, height: ch,
            backgroundImage: 'linear-gradient(#0000000d 1px, transparent 1px), linear-gradient(90deg, #0000000d 1px, transparent 1px)',
            backgroundSize: `${1000 * scale}px ${1000 * scale}px`,
          }}
          onPointerDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <span className={cn('absolute bg-primary-600 text-white text-[11px] font-bold px-2 py-0.5 rounded',
            entry === 'top' && 'top-0 left-1/2 -translate-x-1/2', entry === 'bottom' && 'bottom-0 left-1/2 -translate-x-1/2',
            entry === 'left' && 'left-0 top-1/2 -translate-y-1/2', entry === 'right' && 'right-0 top-1/2 -translate-y-1/2')}>Entrance</span>
          {floorItems.filter((s) => placed[s.key]).map((it) => {
            const p = placed[it.key];
            const d = dims(it, p);
            const bad = overlaps.has(it.key);
            const isPod = it.kind === POD;
            return (
              <div
                key={it.key}
                onPointerDown={(e) => startDrag(e, it, false)}
                className={cn('absolute rounded-md border-2 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing leading-none text-center overflow-hidden',
                  bad ? 'border-red-500 bg-red-100 text-red-700'
                    : selected === it.key ? 'border-primary-700 bg-primary-600 text-white'
                    : isPod ? 'border-primary-600 bg-white text-primary-700' : 'border-slate-500 bg-slate-200 text-slate-700')}
                style={{ left: p.x * scale, top: p.y * scale, width: d.w * scale, height: d.l * scale, fontSize: Math.max(8, Math.min(14, Math.min(d.w, d.l) * scale * 0.3)) }}
                title={`${it.name} · ${(d.w / 1000).toFixed(2)} m × ${(d.l / 1000).toFixed(2)} m`}
              >
                <b>{it.name}</b>
                {isPod && it.seats.length > 1 && <small style={{ fontSize: 9 }}>U+L</small>}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-[12px] text-slate-500 mt-1">Hall {(W / 1000).toFixed(1)} m × {(D / 1000).toFixed(1)} m. One grid square is 1 m. Pods are drawn at their real size: single 1.14 m, double 1.58 m, king 1.95 m wide, all 2.06 m long. Keys: R rotates, Delete removes, Ctrl or Cmd + Z undoes.</p>

      <div className="mt-4">
        <h3 className="text-[14px] font-semibold mb-2">Pods not placed yet ({trayItems.length})</h3>
        {trayItems.length === 0 ? <p className="text-[14px] text-slate-500">Every pod on this floor is on the plan.</p> : (
          <div className="flex flex-wrap gap-2">
            {trayItems.map((it) => (
              <div key={it.key} onPointerDown={(e) => startDrag(e, it, true)}
                className="touch-none select-none cursor-grab min-w-[64px] px-3 py-2 rounded-lg border-2 border-dashed border-primary-600 bg-white text-primary-700 text-center">
                <b className="text-[14px]">{it.name}</b>
                <div className="text-[11px] text-slate-500">{it.seats.length > 1 ? 'Upper + lower' : it.seats[0].deck === 'upper' ? 'Upper' : 'Lower'} · {it.seats[0].podType}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4">
        <h3 className="text-[14px] font-semibold mb-2">Add to the hall</h3>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => (
            <button key={a.kind} onClick={() => addAmenity(a)} className={btn}>{a.name} <span className="text-[11px] font-normal text-slate-500">{(a.w / 1000).toFixed(1)} × {(a.l / 1000).toFixed(1)} m</span></button>
          ))}
        </div>
        <p className="text-[12px] text-slate-500 mt-1">The item appears near the top left. Drag it to where it stands. These show on the plan; the 3D view shows pods only.</p>
      </div>

      {drag?.fromTray && dragItem && (
        <div className="fixed z-50 pointer-events-none rounded-md border-2 border-primary-600 bg-primary-600/80 text-white flex items-center justify-center font-bold text-[13px]"
          style={{ left: drag.cx - (dragItem.w * scale) / 2, top: drag.cy - (dragItem.l * scale) / 2, width: dragItem.w * scale, height: dragItem.l * scale }}>
          {dragItem.name}
        </div>
      )}
    </div>
  );
}
