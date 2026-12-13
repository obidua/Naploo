'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, Trash2, Wand2, Save, Loader2 } from 'lucide-react';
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
const GAP_X = 350;
const GAP_Y = 1300;
const MARGIN = 600;

type Stack = { key: string; floor: number; row: string; col: number | null; seats: CanvasSeat[]; w: number; l: number; name: string };
type Pos = { x: number; y: number; rot: 0 | 90 };

const snap = (v: number) => Math.round(v / SNAP) * SNAP;

export default function HallCanvas({ seats, hall, saving, onSave }: { seats: CanvasSeat[]; hall: CanvasHall; saving: boolean; onSave: (objects: any[]) => void }) {
  const W = hall.widthMm, D = hall.depthMm;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(760);
  const [floor, setFloor] = useState<number>(seats[0]?.floor ?? 1);
  const [placed, setPlaced] = useState<Record<string, Pos>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ key: string; cx: number; cy: number; dx: number; dy: number; fromTray: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);

  // one stack = the upper and lower bunk that share a footprint
  const stacks: Stack[] = useMemo(() => {
    const m = new Map<string, Stack>();
    for (const s of seats) {
      const key = s.col != null ? `${s.floor}|${s.row}|${s.col}` : `${s.floor}|${s.row}|id:${s.id}`;
      const w = POD_W[s.podType] || POD_W.single;
      const cur = m.get(key);
      if (cur) { cur.seats.push(s); cur.w = Math.max(cur.w, w); }
      else m.set(key, { key, floor: s.floor, row: s.row, col: s.col, seats: [s], w, l: POD_LEN, name: `${s.row}${s.col ?? ''}` });
    }
    return [...m.values()].sort((a, b) => a.floor - b.floor || a.row.localeCompare(b.row, undefined, { numeric: true }) || (a.col ?? 0) - (b.col ?? 0));
  }, [seats]);

  // load saved positions
  useEffect(() => {
    const byPod = new Map<string, any>();
    for (const o of hall.objects || []) if (o.kind === 'pod' && o.refId) byPod.set(o.refId, o);
    const next: Record<string, Pos> = {};
    for (const st of stacks) {
      const o = st.seats.map((s) => byPod.get(s.id)).find(Boolean);
      if (o) next[st.key] = { x: o.x, y: o.y, rot: o.rotation === 90 || o.rotation === 270 ? 90 : 0 };
    }
    setPlaced(next);
    setDirty(false);
  }, [stacks, hall]);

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
  const floors = [...new Set(stacks.map((s) => s.floor))];
  const dims = (st: Stack, p: Pos) => (p.rot === 90 ? { w: st.l, l: st.w } : { w: st.w, l: st.l });

  const overlaps = useMemo(() => {
    const bad = new Set<string>();
    const list = stacks.filter((s) => s.floor === floor && placed[s.key]);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const pa = placed[a.key], pb = placed[b.key];
        const da = dims(a, pa), db = dims(b, pb);
        if (pa.x < pb.x + db.w && pa.x + da.w > pb.x && pa.y < pb.y + db.l && pa.y + da.l > pb.y) { bad.add(a.key); bad.add(b.key); }
      }
    }
    return bad;
  }, [stacks, placed, floor]);

  function toMm(cx: number, cy: number) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: (cx - r.left) / scale, y: (cy - r.top) / scale };
  }

  function startDrag(e: React.PointerEvent, st: Stack, fromTray: boolean) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelected(st.key);
    if (fromTray) {
      setDrag({ key: st.key, cx: e.clientX, cy: e.clientY, dx: st.w / 2, dy: st.l / 2, fromTray });
    } else {
      const p = toMm(e.clientX, e.clientY);
      const pos = placed[st.key];
      setDrag({ key: st.key, cx: e.clientX, cy: e.clientY, dx: p.x - pos.x, dy: p.y - pos.y, fromTray });
    }
  }

  function moveDrag(e: React.PointerEvent) {
    if (!drag) return;
    const st = stacks.find((s) => s.key === drag.key)!;
    setDrag({ ...drag, cx: e.clientX, cy: e.clientY });
    if (!drag.fromTray) {
      const p = toMm(e.clientX, e.clientY);
      const cur = placed[st.key];
      const d = dims(st, cur);
      setPlaced((prev) => ({ ...prev, [st.key]: { ...cur, x: Math.min(W - d.w, Math.max(0, snap(p.x - drag.dx))), y: Math.min(D - d.l, Math.max(0, snap(p.y - drag.dy))) } }));
      setDirty(true);
    }
  }

  function endDrag(e: React.PointerEvent) {
    if (!drag) return;
    const st = stacks.find((s) => s.key === drag.key)!;
    if (drag.fromTray) {
      const r = canvasRef.current!.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (inside) {
        const p = toMm(e.clientX, e.clientY);
        setPlaced((prev) => ({ ...prev, [st.key]: { x: Math.min(W - st.w, Math.max(0, snap(p.x - st.w / 2))), y: Math.min(D - st.l, Math.max(0, snap(p.y - st.l / 2))), rot: 0 } }));
        setDirty(true);
      }
    }
    setDrag(null);
  }

  function rotate() {
    if (!selected || !placed[selected]) return;
    const st = stacks.find((s) => s.key === selected)!;
    const cur = placed[selected];
    const rot: 0 | 90 = cur.rot === 0 ? 90 : 0;
    const d = dims(st, { ...cur, rot });
    setPlaced((p) => ({ ...p, [selected]: { rot, x: Math.min(W - d.w, cur.x), y: Math.min(D - d.l, cur.y) } }));
    setDirty(true);
  }

  function remove() {
    if (!selected) return;
    setPlaced((p) => { const n = { ...p }; delete n[selected]; return n; });
    setSelected(null);
    setDirty(true);
  }

  // Lay out every pod on this floor row by row, wrapping when the hall width is full.
  function autoArrange() {
    const next = { ...placed };
    let x = MARGIN, y = MARGIN, lastRow = '';
    for (const st of stacks.filter((s) => s.floor === floor)) {
      if (lastRow && st.row !== lastRow) { x = MARGIN; y += POD_LEN + GAP_Y; }
      if (x + st.w + MARGIN > W && x > MARGIN) { x = MARGIN; y += POD_LEN + GAP_Y; }
      next[st.key] = { x: Math.min(x, Math.max(0, W - st.w)), y: Math.min(y, Math.max(0, D - st.l)), rot: 0 };
      x += st.w + GAP_X;
      lastRow = st.row;
    }
    setPlaced(next);
    setDirty(true);
  }

  function save() {
    const keep = (hall.objects || []).filter((o) => o.kind !== 'pod');
    const pods: any[] = [];
    for (const st of stacks) {
      const p = placed[st.key];
      if (!p) continue;
      for (const s of st.seats) {
        pods.push({ id: `pod-${s.id}`, kind: 'pod', refId: s.id, x: p.x, y: p.y, rotation: p.rot, wMm: st.w, dMm: st.l, hMm: s.deck === 'upper' ? 1000 : 1050, label: s.label });
      }
    }
    onSave([...keep, ...pods]);
  }

  const trayStacks = stacks.filter((s) => s.floor === floor && !placed[s.key]);
  const placedCount = stacks.filter((s) => s.floor === floor && placed[s.key]).length;
  const totalCount = stacks.filter((s) => s.floor === floor).length;
  const entry = hall.entrySide;
  const dragStack = drag ? stacks.find((s) => s.key === drag.key) : null;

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
        <button onClick={autoArrange} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-gray-300 text-[14px] font-semibold"><Wand2 className="w-4 h-4" /> Auto-arrange</button>
        <button onClick={rotate} disabled={!selected || !placed[selected]} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-gray-300 text-[14px] font-semibold disabled:opacity-40"><RotateCw className="w-4 h-4" /> Rotate</button>
        <button onClick={remove} disabled={!selected || !placed[selected]} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-gray-300 text-[14px] font-semibold disabled:opacity-40"><Trash2 className="w-4 h-4" /> Take off the plan</button>
        <button onClick={save} disabled={saving || !dirty || overlaps.size > 0} className="ml-auto inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-primary-600 text-white text-[14px] font-semibold disabled:opacity-50">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save layout
        </button>
      </div>

      <p className="text-[13px] text-slate-500 mb-2">
        {placedCount} of {totalCount} pods placed. {overlaps.size > 0 ? <span className="text-red-600 font-semibold">Pods in red overlap. Move them apart to save.</span> : 'Drag a pod from the tray onto the hall, then drag it to the exact spot.'}
      </p>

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
          {stacks.filter((s) => s.floor === floor && placed[s.key]).map((st) => {
            const p = placed[st.key];
            const d = dims(st, p);
            const bad = overlaps.has(st.key);
            const both = st.seats.length > 1;
            return (
              <div
                key={st.key}
                onPointerDown={(e) => startDrag(e, st, false)}
                className={cn('absolute rounded-md border-2 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing leading-none',
                  bad ? 'border-red-500 bg-red-100 text-red-700' : selected === st.key ? 'border-primary-700 bg-primary-600 text-white' : 'border-primary-600 bg-white text-primary-700')}
                style={{ left: p.x * scale, top: p.y * scale, width: d.w * scale, height: d.l * scale, fontSize: Math.max(9, Math.min(14, d.w * scale * 0.28)) }}
                title={`${st.name} · ${(d.w / 1000).toFixed(2)} m × ${(d.l / 1000).toFixed(2)} m`}
              >
                <b>{st.name}</b>
                {both && <small style={{ fontSize: 9 }}>U+L</small>}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-[12px] text-slate-500 mt-1">Hall {(W / 1000).toFixed(1)} m × {(D / 1000).toFixed(1)} m. One grid square is 1 m. Pods are drawn at their real size: single 1.14 m, double 1.58 m, king 1.95 m wide, all 2.06 m long.</p>

      <div className="mt-4">
        <h3 className="text-[14px] font-semibold mb-2">Pods not placed yet ({trayStacks.length})</h3>
        {trayStacks.length === 0 ? <p className="text-[14px] text-slate-500">Every pod on this floor is on the plan.</p> : (
          <div className="flex flex-wrap gap-2">
            {trayStacks.map((st) => (
              <div key={st.key} onPointerDown={(e) => startDrag(e, st, true)}
                className="touch-none select-none cursor-grab min-w-[64px] px-3 py-2 rounded-lg border-2 border-dashed border-primary-600 bg-white text-primary-700 text-center">
                <b className="text-[14px]">{st.name}</b>
                <div className="text-[11px] text-slate-500">{st.seats.length > 1 ? 'Upper + lower' : st.seats[0].deck === 'upper' ? 'Upper' : 'Lower'} · {st.seats[0].podType}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {drag?.fromTray && dragStack && (
        <div className="fixed z-50 pointer-events-none rounded-md border-2 border-primary-600 bg-primary-600/80 text-white flex items-center justify-center font-bold text-[13px]"
          style={{ left: drag.cx - (dragStack.w * scale) / 2, top: drag.cy - (dragStack.l * scale) / 2, width: dragStack.w * scale, height: dragStack.l * scale }}>
          {dragStack.name}
        </div>
      )}
    </div>
  );
}
