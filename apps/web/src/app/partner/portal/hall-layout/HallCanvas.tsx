'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, Trash2, Wand2, Save, Loader2, Undo2, FlipVertical2, MoveVertical, MoveHorizontal, Box, LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/utils';
import Hall3D from '@/components/pods/Hall3D';
import { buildScene, type HallSeat } from '@/lib/hallScene';
import {
  AMENITIES, COMFORT_DOOR_CLEAR_MM, MIN_DOOR_CLEAR_MM, MM_PER_FT, POD_LEN, POD_W, podLen, doorSideOf, feetLabel, normaliseRotation, orientationOf, rotationFor, type PodOrientation, type Rotation,
} from '@/lib/hallCatalog';

export interface CanvasSeat {
  id: string; row: string; col: number | null; deck: 'upper' | 'lower'; label: string;
  podType: string; floor: number; status: string;
}
export interface CanvasHall { widthMm: number; depthMm: number; ceilingMm?: number; entrySide: string; objects: any[] }

const SNAP = 50;
const BACK_GAP = 100; // space between two pods standing back to back

type Item = { key: string; kind: string; name: string; w: number; l: number; floor: number; seats: CanvasSeat[]; podType?: string };
type Pos = { x: number; y: number; rot: Rotation };
type Snapshot = { placed: Record<string, Pos>; extras: Record<string, Item> };

const snap = (v: number) => Math.round(v / SNAP) * SNAP;
const m2 = (mm: number) => `${(mm / 1000).toFixed(2)} m`;
const isTurned = (r: Rotation) => r === 90 || r === 270;

type Rect = { key: string; x: number; y: number; w: number; l: number };
type Gap = { side: 'left' | 'right' | 'up' | 'down'; mm: number; to: string; x1: number; y1: number; x2: number; y2: number };

// Distance from one item to the nearest thing on each side: another item that lines up with it, or the wall.
function measure(r: Rect, others: Rect[], W: number, D: number): Gap[] {
  const out: Gap[] = [];
  const cy = r.y + r.l / 2, cx = r.x + r.w / 2;
  const vOverlap = (o: Rect) => r.y < o.y + o.l && r.y + r.l > o.y;
  const hOverlap = (o: Rect) => r.x < o.x + o.w && r.x + r.w > o.x;
  const left = others.filter((o) => vOverlap(o) && o.x + o.w <= r.x).sort((a, b) => b.x + b.w - (a.x + a.w))[0];
  const right = others.filter((o) => vOverlap(o) && o.x >= r.x + r.w).sort((a, b) => a.x - b.x)[0];
  const up = others.filter((o) => hOverlap(o) && o.y + o.l <= r.y).sort((a, b) => b.y + b.l - (a.y + a.l))[0];
  const down = others.filter((o) => hOverlap(o) && o.y >= r.y + r.l).sort((a, b) => a.y - b.y)[0];
  const ly = left ? Math.max(r.y, left.y) / 2 + Math.min(r.y + r.l, left.y + left.l) / 2 : cy;
  const ry = right ? Math.max(r.y, right.y) / 2 + Math.min(r.y + r.l, right.y + right.l) / 2 : cy;
  const ux = up ? Math.max(r.x, up.x) / 2 + Math.min(r.x + r.w, up.x + up.w) / 2 : cx;
  const dx = down ? Math.max(r.x, down.x) / 2 + Math.min(r.x + r.w, down.x + down.w) / 2 : cx;
  out.push({ side: 'left', mm: left ? r.x - (left.x + left.w) : r.x, to: left ? left.key : 'wall', x1: left ? left.x + left.w : 0, y1: ly, x2: r.x, y2: ly });
  out.push({ side: 'right', mm: right ? right.x - (r.x + r.w) : W - (r.x + r.w), to: right ? right.key : 'wall', x1: r.x + r.w, y1: ry, x2: right ? right.x : W, y2: ry });
  out.push({ side: 'up', mm: up ? r.y - (up.y + up.l) : r.y, to: up ? up.key : 'wall', x1: ux, y1: up ? up.y + up.l : 0, x2: ux, y2: r.y });
  out.push({ side: 'down', mm: down ? down.y - (r.y + r.l) : D - (r.y + r.l), to: down ? down.key : 'wall', x1: dx, y1: r.y + r.l, x2: dx, y2: down ? down.y : D });
  return out;
}
const POD = 'pod';

export default function HallCanvas({ seats, hall, floor, saving, onSave }: { seats: CanvasSeat[]; hall: CanvasHall; floor: number; saving: boolean; onSave: (objects: any[]) => void }) {
  const W = hall.widthMm, D = hall.depthMm;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 700, h: 520 });
  const [rtab, setRtab] = useState<'selected' | 'arrange' | 'place'>('place');
  const [dropOrient, setDropOrient] = useState<PodOrientation>('horizontal'); // direction a pod gets when dropped from the tray
  const skipTab = useRef(false);
  const [mode, setMode] = useState<'edit' | '3d'>('edit');
  const [placed, setPlaced] = useState<Record<string, Pos>>({});
  const [extras, setExtras] = useState<Record<string, Item>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ key: string; cx: number; cy: number; dx: number; dy: number; fromTray: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [aisleFt, setAisleFt] = useState(3); // feet; never below 2.5 ft in front of a door
  const [gap, setGap] = useState(500);
  const [note, setNote] = useState('');
  const [showAll, setShowAll] = useState(true);
  const [rowGap, setRowGap] = useState(0); // mm between pods standing side by side. 0 = touching, no gap
  const [magnet, setMagnet] = useState(true); // dragged pods click onto the edge of their neighbours
  const history = useRef<Snapshot[]>([]);
  const stateRef = useRef<Snapshot>({ placed: {}, extras: {} });
  stateRef.current = { placed, extras };

  // one pod item = the upper and lower bunk that share a footprint
  const podItems: Item[] = useMemo(() => {
    const m = new Map<string, Item>();
    for (const s of seats) {
      if (s.floor !== floor) continue;
      const key = s.col != null ? `${s.floor}|${s.row}|${s.col}` : `${s.floor}|${s.row}|id:${s.id}`;
      const w = POD_W[s.podType] || POD_W.single;
      const cur = m.get(key);
      if (cur) { cur.seats.push(s); if (w > cur.w) { cur.w = w; cur.podType = s.podType; } }
      else m.set(key, { key, kind: POD, floor: s.floor, name: `${s.row}${s.col ?? ''}`, w, l: podLen(s.podType), seats: [s], podType: s.podType });
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [seats, floor]);

  const items: Item[] = useMemo(() => [...podItems, ...Object.values(extras)], [podItems, extras]);
  const itemOf = useCallback((key: string) => items.find((i) => i.key === key), [items]);

  // load saved positions and amenities for this floor
  useEffect(() => {
    const byPod = new Map<string, any>();
    const ex: Record<string, Item> = {};
    const pos: Record<string, Pos> = {};
    for (const o of hall.objects || []) {
      if (o.kind === POD && o.refId) byPod.set(o.refId, o);
      else if (AMENITIES.some((a) => a.kind === o.kind) && o.id && (o.floor == null || o.floor === 0 || o.floor === floor)) {
        const key = `am-${o.id}`;
        ex[key] = { key, kind: o.kind, name: o.label || o.kind, w: o.wMm, l: o.dMm, floor, seats: [] };
        pos[key] = { x: o.x, y: o.y, rot: normaliseRotation(o.rotation) };
      }
    }
    for (const it of podItems) {
      const o = it.seats.map((s) => byPod.get(s.id)).find(Boolean);
      if (o) pos[it.key] = { x: o.x, y: o.y, rot: normaliseRotation(o.rotation) };
    }
    setPlaced(pos);
    setExtras(ex);
    setDirty(false);
    setSelected(null);
    history.current = [];
  }, [podItems, hall, floor]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const read = () => setArea({ w: Math.max(260, el.clientWidth), h: Math.max(240, el.clientHeight) });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    read();
    return () => ro.disconnect();
  }, []);

  // the whole hall always fits the free space, so nothing has to be scrolled to reach a corner
  const scale = Math.max(0.01, Math.min((area.w - 4) / W, (area.h - 4) / D));
  const cw = W * scale;
  const ch = D * scale;
  // Clicking a pod on the plan opens its tools. Dropping one from the tray does not, so the next pod can be dragged straight away.
  useEffect(() => {
    if (!selected) return;
    if (skipTab.current) { skipTab.current = false; return; }
    setRtab('selected');
  }, [selected]);
  const dims = (it: Item, p: Pos) => (isTurned(p.rot) ? { w: it.l, l: it.w } : { w: it.w, l: it.l });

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
    const list = items.filter((i) => placed[i.key]);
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
  }, [items, placed]);

  // Free floor in front of each pod door: to the next pod, fixture or wall. Under 2.5 ft the pod cannot be saved.
  const doorClear = useMemo(() => {
    const rects: Rect[] = items.filter((i) => placed[i.key] && i.kind !== 'door').map((i) => { const d = dims(i, placed[i.key]); return { key: i.key, x: placed[i.key].x, y: placed[i.key].y, w: d.w, l: d.l }; });
    const out: Record<string, { mm: number; side: 'up' | 'down' | 'left' | 'right'; to: string }> = {};
    for (const it of items) {
      const p = placed[it.key];
      if (!p || it.kind !== POD) continue;
      const r = rects.find((x) => x.key === it.key);
      if (!r) continue;
      const side = doorSideOf(p.rot);
      const g = measure(r, rects.filter((o) => o.key !== it.key), W, D).find((x) => x.side === side);
      if (g) out[it.key] = { mm: g.mm, side, to: g.to };
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, placed, W, D]);
  const tight = useMemo(() => new Set(Object.entries(doorClear).filter(([, v]) => v.mm < MIN_DOOR_CLEAR_MM).map(([k]) => k)), [doorClear]);

  function toMm(cx: number, cy: number) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: (cx - r.left) / scale, y: (cy - r.top) / scale };
  }

  function startDrag(e: React.PointerEvent, it: Item, fromTray: boolean) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (fromTray) skipTab.current = true;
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
      let nx = snap(p.x - drag.dx), ny = snap(p.y - drag.dy);
      if (magnet) ({ x: nx, y: ny } = magnetise(it.key, nx, ny, d.w, d.l));
      setPlaced((prev) => ({ ...prev, [it.key]: { ...cur, x: Math.min(W - d.w, Math.max(0, nx)), y: Math.min(D - d.l, Math.max(0, ny)) } }));
      setDirty(true);
    }
  }

  // Pull a dragged item onto the edge of a neighbour when it is close, so pods can stand side by side with no gap
  // and line up exactly. Works within 18 cm; hold nothing, or untick "Click pods onto their neighbours" to move freely.
  function magnetise(key: string, x: number, y: number, w: number, l: number) {
    const MAG = 180;
    let bx = x, by = y, dx = MAG + 1, dy = MAG + 1;
    const tryX = (c: number) => { const dd = Math.abs(c - x); if (dd < dx) { dx = dd; bx = c; } };
    const tryY = (c: number) => { const dd = Math.abs(c - y); if (dd < dy) { dy = dd; by = c; } };
    for (const o of items) {
      if (o.key === key || !placed[o.key] || o.kind === 'door') continue;
      const od = dims(o, placed[o.key]);
      const r = { x: placed[o.key].x, y: placed[o.key].y, w: od.w, l: od.l };
      const sameRow = y < r.y + r.l + MAG && y + l > r.y - MAG; // roughly level with this neighbour
      const sameCol = x < r.x + r.w + MAG && x + w > r.x - MAG;
      if (sameRow) { tryX(r.x + r.w + rowGap); tryX(r.x - w - rowGap); }
      tryX(r.x); tryX(r.x + r.w - w);
      if (sameCol) { tryY(r.y + r.l + rowGap); tryY(r.y - l - rowGap); }
      tryY(r.y); tryY(r.y + r.l - l);
    }
    return { x: dx <= MAG ? bx : x, y: dy <= MAG ? by : y };
  }

  // Push the pods standing in a line against each other (or the chosen gap), starting from the one furthest left (row) or top (column).
  function closeGaps(axis: 'row' | 'column') {
    if (!selected || !placed[selected]) return;
    const selIt = itemOf(selected);
    if (!selIt) return;
    const sp = placed[selected], sd = dims(selIt, sp);
    const group = podItems.filter((i) => {
      const p = placed[i.key];
      if (!p) return false;
      const d = dims(i, p);
      if (axis === 'row') return Math.min(p.y + d.l, sp.y + sd.l) - Math.max(p.y, sp.y) >= Math.min(d.l, sd.l) * 0.5;
      return Math.min(p.x + d.w, sp.x + sd.w) - Math.max(p.x, sp.x) >= Math.min(d.w, sd.w) * 0.5;
    }).sort((a, b) => (axis === 'row' ? placed[a.key].x - placed[b.key].x : placed[a.key].y - placed[b.key].y));
    if (group.length < 2) { setNote('There is no other pod in line with this one.'); return; }
    const next = { ...placed };
    let cursor = axis === 'row' ? placed[group[0].key].x : placed[group[0].key].y;
    for (const it of group) {
      const p = placed[it.key], d = dims(it, p);
      let x = p.x, y = p.y;
      if (axis === 'row') {
        x = cursor;
        // pods with the same door side line up on the door edge, so every door opens onto the same aisle
        if (doorSideOf(p.rot) === doorSideOf(sp.rot)) y = doorSideOf(sp.rot) === 'down' ? sp.y + sd.l - d.l : sp.y;
        cursor += d.w + rowGap;
      } else {
        y = cursor;
        x = sp.x;
        cursor += d.l + rowGap;
      }
      if (x < 0 || y < 0 || x + d.w > W || y + d.l > D) { setNote('The line does not fit inside the hall. Make the hall bigger or take a pod out of the line.'); return; }
      next[it.key] = { ...p, x, y };
    }
    const inGroup = new Set(group.map((g) => g.key));
    for (const g of group) {
      const gp = next[g.key], gd = dims(g, gp);
      for (const o of items) {
        if (inGroup.has(o.key) || !next[o.key] || o.kind === 'door') continue;
        const od = dims(o, next[o.key]);
        if (gp.x < next[o.key].x + od.w && gp.x + gd.w > next[o.key].x && gp.y < next[o.key].y + od.l && gp.y + gd.l > next[o.key].y) { setNote(`${o.name} is in the way. Move it first.`); return; }
      }
    }
    remember();
    setPlaced(next);
    setDirty(true);
    setNote(`${group.length} pods now stand in a line${rowGap ? ` with ${rowGap} mm between them` : ' with no gap'}.`);
  }

  function endDrag(e: React.PointerEvent) {
    if (!drag) return;
    const it = itemOf(drag.key);
    if (it && drag.fromTray) {
      const r = canvasRef.current?.getBoundingClientRect();
      const inside = !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (inside) {
        const p = toMm(e.clientX, e.clientY);
        const rot = it.kind === POD ? rotationFor(dropOrient, 'down') : 0;
        const dd = isTurned(rot) ? { w: it.l, l: it.w } : { w: it.w, l: it.l };
        setPlaced((prev) => ({ ...prev, [it.key]: { x: Math.min(W - dd.w, Math.max(0, snap(p.x - dd.w / 2))), y: Math.min(D - dd.l, Math.max(0, snap(p.y - dd.l / 2))), rot } }));
        setDirty(true);
      } else history.current.pop();
    }
    setDrag(null);
  }

  // Put the selected item in a new rotation. The item keeps its top-left corner and stays inside the hall.
  const turnTo = useCallback((make: (cur: Rotation, it: Item) => Rotation) => {
    const { placed: pl } = stateRef.current;
    if (!selected || !pl[selected]) return;
    const it = items.find((i) => i.key === selected);
    if (!it) return;
    const cur = pl[selected];
    const rot = make(cur.rot, it);
    if (rot === cur.rot) return;
    remember();
    const d = isTurned(rot) ? { w: it.l, l: it.w } : { w: it.w, l: it.l };
    setPlaced((p) => ({ ...p, [selected]: { rot, x: Math.min(W - d.w, cur.x), y: Math.min(D - d.l, cur.y) } }));
    setDirty(true);
  }, [selected, items, W, D]);

  const rotate = useCallback(() => turnTo((r) => (((r + 90) % 360) as Rotation)), [turnTo]);
  const flipDoor = useCallback(() => turnTo((r) => (((r + 180) % 360) as Rotation)), [turnTo]);
  const setOrientation = useCallback((o: PodOrientation) => turnTo((r) => rotationFor(o, doorSideOf(r))), [turnTo]);

  const remove = useCallback(() => {
    if (!selected) return;
    remember();
    setPlaced((p) => { const n = { ...p }; delete n[selected]; return n; });
    if (selected.startsWith('am-') || selected.startsWith('new-')) setExtras((x) => { const n = { ...x }; delete n[selected]; return n; });
    setSelected(null);
    setDirty(true);
  }, [selected]);

  useEffect(() => {
    if (mode !== 'edit') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (e.key === 'r' || e.key === 'R') rotate();
      else if (e.key === 'f' || e.key === 'F') flipDoor();
      else if (e.key === 'h' || e.key === 'H') setOrientation('horizontal');
      else if (e.key === 'v' || e.key === 'V') setOrientation('vertical');
      else if (e.key === 'Delete' || e.key === 'Backspace') remove();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, undo, rotate, flipDoor, setOrientation, remove]);

  function addAmenity(a: (typeof AMENITIES)[number]) {
    remember();
    const key = `new-${a.kind}-${Date.now()}`;
    setExtras((x) => ({ ...x, [key]: { key, kind: a.kind, name: a.name, w: a.w, l: a.l, floor, seats: [] } }));
    setPlaced((p) => ({ ...p, [key]: { x: snap(Math.max(0, Math.min(W - a.w, 300))), y: snap(Math.max(0, Math.min(D - a.l, 300))), rot: 0 } }));
    setSelected(key);
    setDirty(true);
  }

  // Fill the hall with this floor's pods. Horizontal pods lie left to right, vertical pods stand up and down.
  // "Shared aisle" turns every second row around so two rows face each other across one aisle.
  function autoArrange(orient: PodOrientation, shared: boolean, onlyUnplaced = false) {
    remember();
    const aisle = Math.max(MIN_DOOR_CLEAR_MM, Math.round(aisleFt * MM_PER_FT));
    const list = onlyUnplaced ? podItems.filter((it) => !placed[it.key]) : podItems;
    const next = { ...placed };
    if (!onlyUnplaced) for (const it of list) delete next[it.key];
    const rotA = rotationFor(orient, 'down');
    const rotB = rotationFor(orient, 'up');
    const fp = (it: Item, rot: Rotation) => (isTurned(rot) ? { w: it.l, l: it.w } : { w: it.w, l: it.l });
    const usableX = gap, usableW = W - gap * 2, bottom = D - gap;
    const blocks = Object.keys(extras).filter((k) => next[k]).map((k) => { const d = dims(extras[k], next[k]); return { x: next[k].x, y: next[k].y, w: d.w, l: d.l }; });
    // pods already on the plan stay where they are; the new rows start below the lowest one
    let startY = gap;
    if (onlyUnplaced) {
      for (const it of podItems) {
        const pp = next[it.key];
        if (!pp) continue;
        const d = dims(it, pp);
        blocks.push({ x: pp.x, y: pp.y, w: d.w, l: d.l });
        startY = Math.max(startY, pp.y + d.l + aisle);
      }
    }
    const hits = (x: number, y: number, w: number, l: number) => blocks.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.l && y + l > b.y);
    if (onlyUnplaced) {
      // Fill the free floor: each pod goes to the first spot (top to bottom, left to right) that is clear of pods and fixtures,
      // and keeps the 3 ft in front of its door free. Two pods may face each other across one aisle.
      const occ = blocks.slice();
      const wallsOk = (x: number, y: number, w: number, l: number) => x >= gap && y >= gap && x + w <= W - gap && y + l <= D - gap;
      const free = (x: number, y: number, w: number, l: number) => !occ.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.l && y + l > b.y);
      let putCount = 0;
      for (const it of list) {
        let best: { x: number; y: number; rot: Rotation } | null = null;
        for (const rot of [rotA, rotB]) {
          const d = fp(it, rot);
          const xs = [gap, ...occ.map((b) => b.x + b.w + rowGap)];
          const ys = [gap, ...occ.flatMap((b) => [b.y, b.y + b.l, b.y + b.l + aisle])];
          for (const y of ys) for (const x of xs) {
            if (!wallsOk(x, y, d.w, d.l) || !free(x, y, d.w, d.l)) continue;
            const front = doorSideOf(rot) === 'down' ? { y: y + d.l, ok: y + d.l + aisle <= D } : { y: y - aisle, ok: y - aisle >= 0 };
            if (!front.ok || !free(x, front.y, d.w, aisle)) continue;
            if (!best || y < best.y || (y === best.y && x < best.x)) best = { x, y, rot };
          }
        }
        if (best) { next[it.key] = best; const d = fp(it, best.rot); occ.push({ x: best.x, y: best.y, w: d.w, l: d.l }); putCount++; }
      }
      setPlaced(next);
      setDirty(true);
      setNote(putCount < list.length ? `${list.length - putCount} pods did not fit in the free floor. Make the hall bigger, use a narrower aisle, or place them by hand.` : '');
      return;
    }
    // Work out which pods go in the next row and how deep that row is, without placing them yet.
    const planBand = (from: number, rot: Rotation) => {
      const picks: { it: Item; x: number; d: { w: number; l: number } }[] = [];
      let x = usableX, i = from, depth = 0;
      while (i < list.length) {
        const it = list[i];
        const d = fp(it, rot);
        if (x + d.w > usableX + usableW) break;
        picks.push({ it, x, d });
        depth = Math.max(depth, d.l);
        x += d.w + rowGap;
        i++;
      }
      return { picks, depth };
    };
    // A row of pods at height y. Pods whose door faces down line up on the bottom edge, so every door opens onto the aisle.
    const place = (picks: { it: Item; x: number; d: { w: number; l: number } }[], by: number, depth: number, rot: Rotation) => {
      let count = 0;
      for (const pk of picks) {
        const py = doorSideOf(rot) === 'down' ? by + depth - pk.d.l : by;
        if (py + pk.d.l > bottom || hits(pk.x, py, pk.d.w, pk.d.l)) continue; // skip a spot blocked by a fixture
        next[pk.it.key] = { x: pk.x, y: py, rot };
        count++;
      }
      return count;
    };
    let idx = 0, y = startY, placedCount = 0;
    while (idx < list.length) {
      const bandA = planBand(idx, rotA);
      // a row whose doors open onto a wall or onto the next row's back still needs room to get out
      if (!bandA.picks.length || y + bandA.depth + MIN_DOOR_CLEAR_MM > D) break;
      placedCount += place(bandA.picks, y, bandA.depth, rotA);
      idx += bandA.picks.length;
      let nextY = y + bandA.depth + aisle;
      if (shared && idx < list.length) {
        // second row faces the first across one aisle
        const bandB = planBand(idx, rotB);
        if (bandB.picks.length && nextY + bandB.depth <= bottom) {
          placedCount += place(bandB.picks, nextY, bandB.depth, rotB);
          idx += bandB.picks.length;
          nextY = nextY + bandB.depth + BACK_GAP;
        }
      }
      y = nextY;
    }
    setPlaced(next);
    setDirty(true);
    setNote(placedCount < list.length ? `${list.length - placedCount} pods did not fit in this hall. Make the hall bigger, use a narrower aisle, or place them by hand.` : '');
  }

  // what gets saved, and what the 3D preview draws
  const toObjects = useCallback(() => {
    const objects: any[] = [];
    for (const it of items) {
      const p = placed[it.key];
      if (!p) continue;
      if (it.kind === POD) {
        for (const s of it.seats) objects.push({ id: `pod-${s.id}`, kind: POD, refId: s.id, x: p.x, y: p.y, rotation: p.rot, wMm: it.w, dMm: it.l, hMm: s.deck === 'upper' ? 1000 : 1050, label: s.label });
      } else {
        const def = AMENITIES.find((a) => a.kind === it.kind);
        objects.push({ id: it.key.replace(/^(am|new)-/, ''), kind: it.kind, refId: null, x: p.x, y: p.y, rotation: p.rot, wMm: it.w, dMm: it.l, hMm: def?.h ?? 2400, label: it.name, floor });
      }
    }
    return objects;
  }, [items, placed, floor]);

  function save() { onSave(toObjects()); }

  const previewScene = useMemo(() => {
    if (mode !== '3d') return null;
    const objs = toObjects();
    const onPlan = new Set(objs.filter((o) => o.kind === POD).map((o) => o.refId));
    // pods not placed yet are left out, so the preview shows the hall at its real size
    return buildScene((seats as unknown as HallSeat[]).filter((x) => onPlan.has(x.id)), { widthMm: W, depthMm: D, ceilingMm: hall.ceilingMm || 3000, entrySide: (hall.entrySide as any) || 'bottom', objects: objs }, floor);
  }, [mode, seats, W, D, hall.ceilingMm, hall.entrySide, toObjects, floor]);

  const rectOf = (it: Item): Rect | null => { const p = placed[it.key]; if (!p || it.kind === 'door') return null; const d = dims(it, p); return { key: it.key, x: p.x, y: p.y, w: d.w, l: d.l }; };
  const allRects = items.map(rectOf).filter(Boolean) as Rect[];
  const focusKey = drag && !drag.fromTray ? drag.key : selected;
  const focusItem = focusKey ? itemOf(focusKey) : undefined;
  const focusRect = focusItem ? rectOf(focusItem) : null;
  const focusGaps = focusRect ? measure(focusRect, allRects.filter((r) => r.key !== focusRect.key), W, D) : [];
  const nameOf = (k: string) => (k === 'wall' ? 'wall' : itemOf(k)?.name || k);
  const entryPt = hall.entrySide === 'top' ? { x: W / 2, y: 0 } : hall.entrySide === 'left' ? { x: 0, y: D / 2 } : hall.entrySide === 'right' ? { x: W, y: D / 2 } : { x: W / 2, y: D };
  const toEntrance = focusRect ? (() => {
    const cx = Math.min(Math.max(entryPt.x, focusRect.x), focusRect.x + focusRect.w);
    const cy = Math.min(Math.max(entryPt.y, focusRect.y), focusRect.y + focusRect.l);
    return { mm: Math.round(Math.hypot(entryPt.x - cx, entryPt.y - cy)), x1: cx, y1: cy, x2: entryPt.x, y2: entryPt.y };
  })() : null;
  // gaps between neighbours for the "all gaps" view (right and down only, so each gap shows once)
  const allGaps = showAll ? allRects.flatMap((r) => measure(r, allRects.filter((o) => o.key !== r.key), W, D).filter((g) => (g.side === 'right' || g.side === 'down') && g.to !== 'wall' && g.mm > 0)) : [];

  function setFocusPos(axis: 'x' | 'y', metres: number) {
    if (!focusItem || !focusRect || !placed[focusItem.key] || !Number.isFinite(metres)) return;
    remember();
    const max = axis === 'x' ? W - focusRect.w : D - focusRect.l;
    const v = Math.min(max, Math.max(0, Math.round((metres * 1000) / 10) * 10));
    setPlaced((pl) => ({ ...pl, [focusItem.key]: { ...pl[focusItem.key], [axis]: v } }));
    setDirty(true);
  }
  const placedSeatIds = useMemo(() => new Set(podItems.filter((s) => placed[s.key]).flatMap((s) => s.seats.map((q) => q.id))), [podItems, placed]);
  const trayItems = podItems.filter((s) => !placed[s.key]);
  const placedPods = podItems.filter((s) => placed[s.key]);
  const totalPods = podItems.length;
  const podArea = placedPods.reduce((a, s) => a + s.w * s.l, 0);
  const efficiency = Math.round((podArea / (W * D)) * 100);
  const sleepers = placedPods.reduce((a, s) => a + s.seats.length, 0);
  const entry = hall.entrySide;
  const dragItem = drag ? itemOf(drag.key) : null;
  const ghost = dragItem ? (dragItem.kind === POD && dropOrient === 'horizontal' ? { w: dragItem.l, l: dragItem.w } : { w: dragItem.w, l: dragItem.l }) : { w: 0, l: 0 };
  const selPos = selected ? placed[selected] : undefined;
  const selIsPod = !!selected && itemOf(selected)?.kind === POD;
  const btn = 'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-gray-300 text-[14px] font-semibold disabled:opacity-40 bg-white';
  const btnOn = 'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-primary-600 bg-primary-600 text-white text-[14px] font-semibold';
  const num = 'w-[84px] min-h-[40px] rounded-xl border border-gray-300 px-2 text-[14px]';

  const tabBtn = (id: 'selected' | 'arrange' | 'place', label: string) => (
    <button role="tab" aria-selected={rtab === id} onClick={() => setRtab(id)}
      className={cn('flex-1 min-h-[40px] px-2 rounded-lg text-[13px] font-semibold', rtab === id ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-gray-100')}>{label}</button>
  );

  return (
    <div className="contents" onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
      {/* centre: the plan, as large as the free space allows */}
      <div className="min-w-0 flex flex-col gap-2 p-3 lg:h-full lg:min-h-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-gray-100 rounded-xl p-1" role="tablist" aria-label="Plan view">
            <button role="tab" aria-selected={mode === 'edit'} onClick={() => setMode('edit')} className={cn('min-h-[38px] px-3 rounded-lg text-[14px] font-semibold inline-flex items-center gap-1.5', mode === 'edit' ? 'bg-primary-600 text-white' : 'text-slate-600')}><LayoutGrid className="w-4 h-4" /> 2D plan</button>
            <button role="tab" aria-selected={mode === '3d'} onClick={() => setMode('3d')} className={cn('min-h-[38px] px-3 rounded-lg text-[14px] font-semibold inline-flex items-center gap-1.5', mode === '3d' ? 'bg-primary-600 text-white' : 'text-slate-600')}><Box className="w-4 h-4" /> 3D view</button>
          </div>
          {mode === 'edit' && <button onClick={undo} className={btn} title="Undo (Ctrl or Cmd + Z)"><Undo2 className="w-4 h-4" /> Undo</button>}
          <span className="text-[13px] text-slate-600 min-w-0 flex-1 truncate" title={`${placedPods.length} of ${totalPods} placed`}>
            <b>{placedPods.length}</b> of {totalPods} placed · {sleepers} pods · {efficiency}% of floor
            {overlaps.size > 0 && <span className="text-red-600 font-semibold"> · Red items overlap</span>}
            {overlaps.size === 0 && tight.size > 0 && <span className="text-red-600 font-semibold"> · {tight.size} {tight.size === 1 ? 'pod has' : 'pods have'} under 2.5 ft in front of the door</span>}
          </span>
          <button onClick={save} disabled={saving || !dirty || overlaps.size > 0 || tight.size > 0} className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-primary-600 text-white text-[14px] font-semibold disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save floor {floor}
          </button>
        </div>
        {note && <p className="text-[13px] text-amber-700" role="status">{note}</p>}

        <div ref={wrapRef} className="relative flex-1 min-h-[340px] lg:min-h-0">
          <div className="absolute inset-0 flex items-center justify-center">
            {mode === '3d' && previewScene ? (
              <div className="w-full self-start">
                <Hall3D seats={(seats as unknown as HallSeat[]).filter((x) => placedSeatIds.has(x.id))} hall={null} floor={floor} scene={previewScene} selectedIds={[]} height={Math.max(280, area.h - 84)} />
              </div>
            ) : (
              <div
                ref={canvasRef}
                className="relative rounded-lg border-2 border-slate-400 bg-[#faf8f2] touch-none select-none overflow-hidden shrink-0"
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
                <svg className="absolute inset-0 pointer-events-none" width={cw} height={ch} style={{ zIndex: 5 }}>
                  {allGaps.map((g, i) => (
                    <g key={`a${i}`}>
                      <line x1={g.x1 * scale} y1={g.y1 * scale} x2={g.x2 * scale} y2={g.y2 * scale} stroke={g.mm > 150 && g.mm < 300 ? '#dc2626' : '#94a3b8'} strokeWidth={1} strokeDasharray="3 2" />
                      <text x={((g.x1 + g.x2) / 2) * scale} y={((g.y1 + g.y2) / 2) * scale - 2} fontSize={9} textAnchor="middle" fill={g.mm > 150 && g.mm < 300 ? '#dc2626' : '#64748b'}>{(g.mm / 1000).toFixed(2)}</text>
                    </g>
                  ))}
                  {focusRect && focusGaps.map((g, i) => (
                    <g key={`f${i}`}>
                      <line x1={g.x1 * scale} y1={g.y1 * scale} x2={g.x2 * scale} y2={g.y2 * scale} stroke={g.to === 'wall' ? '#2563eb' : '#d97706'} strokeWidth={1.5} />
                      <rect x={((g.x1 + g.x2) / 2) * scale - 22} y={((g.y1 + g.y2) / 2) * scale - 8} width={44} height={14} rx={3} fill="#fff" stroke={g.to === 'wall' ? '#2563eb' : '#d97706'} strokeWidth={1} />
                      <text x={((g.x1 + g.x2) / 2) * scale} y={((g.y1 + g.y2) / 2) * scale + 3} fontSize={10} fontWeight={700} textAnchor="middle" fill="#111827">{(g.mm / 1000).toFixed(2)} m</text>
                    </g>
                  ))}
                  {toEntrance && toEntrance.mm > 0 && (
                    <g>
                      <line x1={toEntrance.x1 * scale} y1={toEntrance.y1 * scale} x2={toEntrance.x2 * scale} y2={toEntrance.y2 * scale} stroke="#059669" strokeWidth={1.5} strokeDasharray="5 3" />
                      <text x={((toEntrance.x1 + toEntrance.x2) / 2) * scale + 4} y={((toEntrance.y1 + toEntrance.y2) / 2) * scale} fontSize={10} fontWeight={700} fill="#047857">{(toEntrance.mm / 1000).toFixed(2)} m to entrance</text>
                    </g>
                  )}
                </svg>
                {items.filter((i) => i.kind === POD && placed[i.key]).map((it) => {
                  const p = placed[it.key];
                  const d = dims(it, p);
                  const up = doorSideOf(p.rot) === 'up';
                  const c = doorClear[it.key]?.mm ?? 0;
                  const colour = c < MIN_DOOR_CLEAR_MM ? '#dc2626' : c < COMFORT_DOOR_CLEAR_MM ? '#d97706' : '#059669';
                  const depth = Math.min(COMFORT_DOOR_CLEAR_MM, up ? p.y : D - (p.y + d.l));
                  if (depth <= 0) return null;
                  return (
                    <div key={`z-${it.key}`} className="absolute pointer-events-none rounded-sm" title="Free floor in front of the door (3 ft)"
                      style={{ left: p.x * scale, width: d.w * scale, height: depth * scale, top: (up ? p.y - depth : p.y + d.l) * scale, background: `${colour}1f`, borderLeft: `1px dashed ${colour}`, borderRight: `1px dashed ${colour}`, [up ? 'borderTop' : 'borderBottom']: `1px dashed ${colour}` }} />
                  );
                })}
                {items.filter((s) => placed[s.key]).map((it) => {
                  const p = placed[it.key];
                  const d = dims(it, p);
                  const bad = overlaps.has(it.key) || tight.has(it.key);
                  const isPod = it.kind === POD;
                  const door = doorSideOf(p.rot);
                  return (
                    <div
                      key={it.key}
                      onPointerDown={(e) => startDrag(e, it, false)}
                      className={cn('absolute rounded-md border-2 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing leading-none text-center overflow-hidden',
                        bad ? 'border-red-500 bg-red-100 text-red-700'
                          : selected === it.key ? 'border-primary-700 bg-primary-600 text-white'
                          : isPod ? 'border-primary-600 bg-white text-primary-700' : 'border-slate-500 bg-slate-200 text-slate-700')}
                      style={{ left: p.x * scale, top: p.y * scale, width: d.w * scale, height: d.l * scale, fontSize: Math.max(8, Math.min(14, Math.min(d.w, d.l) * scale * 0.3)) }}
                      title={`${it.name} · ${(d.w / 1000).toFixed(2)} m × ${(d.l / 1000).toFixed(2)} m${isPod ? ` · ${orientationOf(p.rot)}, door ${door === 'up' ? 'towards the top' : 'towards the bottom'}` : ''}`}
                    >
                      {isPod && <span className="absolute left-[22%] right-[22%] rounded-sm bg-black/55" style={{ height: 3, [door === 'up' ? 'top' : 'bottom']: 0 }} />}
                      <b>{it.name}</b>
                      {isPod && it.seats.length > 1 && <small style={{ fontSize: 9 }}>Upper over lower</small>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <p className="text-[12px] text-slate-500">{mode === 'edit' ? `Hall ${(W / 1000).toFixed(1)} m × ${(D / 1000).toFixed(1)} m, one grid square is 1 m. ` : ''}{mode === 'edit' ? 'The dark bar on a pod is its door; the dashed strip in front is the 3 ft guests need to climb down (red = under 2.5 ft). Keys: V vertical, H horizontal, F flip door, R turn, Delete removes, Ctrl or Cmd + Z undoes.' : 'Pods you have not placed yet are left out of this preview.'}</p>
      </div>

      {/* right: tools */}
      <aside className="border-t lg:border-t-0 lg:border-l border-gray-200 bg-white lg:h-full lg:min-h-0 lg:overflow-y-auto p-3 space-y-3">
        <div className="sticky top-0 z-10 -mx-3 -mt-3 px-3 pt-3 pb-2 bg-white">
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1" role="tablist" aria-label="Tools">
          {tabBtn('selected', focusItem ? `Selected: ${focusItem.name}` : 'Selected')}
          {tabBtn('arrange', 'Arrange')}
          {tabBtn('place', `Place (${trayItems.length})`)}
        </div>
        </div>

        {rtab === 'selected' && (
          <div className="space-y-3">
            {focusItem && focusRect ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setOrientation('vertical')} disabled={!selIsPod || !selPos} className={selPos && selIsPod && orientationOf(selPos.rot) === 'vertical' ? btnOn : btn} title="Press V. Long side runs up and down, door on the short end"><MoveVertical className="w-4 h-4" /> Vertical</button>
                  <button onClick={() => setOrientation('horizontal')} disabled={!selIsPod || !selPos} className={selPos && selIsPod && orientationOf(selPos.rot) === 'horizontal' ? btnOn : btn} title="Press H. Long side runs left to right, door on the long side"><MoveHorizontal className="w-4 h-4" /> Horizontal</button>
                  <button onClick={flipDoor} disabled={!selected || !selPos} className={btn} title="Press F. Door faces the other way"><FlipVertical2 className="w-4 h-4" /> Flip door</button>
                  <button onClick={rotate} disabled={!selected || !selPos} className={btn} title="Press R"><RotateCw className="w-4 h-4" /> Turn 90°</button>
                  <button onClick={() => closeGaps('row')} disabled={!selIsPod || !selPos} className={btn} title="Slide the pods in this line together, left to right"><MoveHorizontal className="w-4 h-4" /> Close row</button>
                  <button onClick={() => closeGaps('column')} disabled={!selIsPod || !selPos} className={btn} title="Slide the pods in this column together, top to bottom"><MoveVertical className="w-4 h-4" /> Close column</button>
                  <button onClick={remove} disabled={!selected || !selPos} className={cn(btn, 'col-span-2')} title="Press Delete"><Trash2 className="w-4 h-4" /> Take off the plan</button>
                </div>
                {placed[focusItem.key] && (
                  <div className="flex flex-wrap items-end gap-3 text-[13px]">
                    <label>From left wall (m)<input className={cn(num, 'block')} type="number" step={0.05} value={(placed[focusItem.key].x / 1000).toFixed(2)} onChange={(e) => setFocusPos('x', Number(e.target.value))} /></label>
                    <label>From top wall (m)<input className={cn(num, 'block')} type="number" step={0.05} value={(placed[focusItem.key].y / 1000).toFixed(2)} onChange={(e) => setFocusPos('y', Number(e.target.value))} /></label>
                    <span className="text-slate-500 w-full">Size {m2(focusRect.w)} × {m2(focusRect.l)}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 text-[13px]">
                  {focusGaps.map((g) => (
                    <div key={g.side} className={cn('rounded-lg px-3 py-2 border', g.to === 'wall' ? 'border-blue-200 bg-blue-50' : 'border-amber-200 bg-amber-50')}>
                      <div className="text-slate-500 capitalize">{g.side === 'up' ? 'Above' : g.side === 'down' ? 'Below' : g.side}</div>
                      <b className="text-[15px]">{m2(g.mm)}</b>
                      <div className="text-slate-500">{g.to === 'wall' ? 'to wall' : `to ${nameOf(g.to)}`}</div>
                    </div>
                  ))}
                  {toEntrance && (
                    <div className="rounded-lg px-3 py-2 border border-emerald-200 bg-emerald-50 col-span-2">
                      <div className="text-slate-500">Entrance</div>
                      <b className="text-[15px]">{m2(toEntrance.mm)}</b> <span className="text-slate-500">nearest point</span>
                    </div>
                  )}
                </div>
                {doorClear[focusItem.key] && (() => {
                  const dc = doorClear[focusItem.key];
                  const bad = dc.mm < MIN_DOOR_CLEAR_MM;
                  return (
                    <div className={cn('rounded-lg px-3 py-2 border text-[13px]', bad ? 'border-red-300 bg-red-50' : dc.mm < COMFORT_DOOR_CLEAR_MM ? 'border-amber-300 bg-amber-50' : 'border-emerald-300 bg-emerald-50')}>
                      <b className="text-[14px]">In front of the door: {feetLabel(dc.mm)} ({m2(dc.mm)})</b>{' '}
                      {dc.to === 'wall' ? 'to the wall' : `to ${nameOf(dc.to)}`}.{' '}
                      {bad ? 'Too tight. Guests need at least 2.5 ft to climb down the ladder and walk out.' : dc.mm < COMFORT_DOOR_CLEAR_MM ? 'Allowed, but 3 ft is more comfortable.' : 'Comfortable.'}
                    </div>
                  );
                })()}
                {focusGaps.some((g) => g.to !== 'wall' && g.mm > 150 && g.mm < 300) && <p className="text-[13px] text-red-600">Gap under 0.30 m between two pods. Guests may not fit through.</p>}
              </>
            ) : <p className="text-[13px] text-slate-500">Click a pod on the plan to turn it, flip its door, or see its distances. Blue lines are distances to the wall, orange to the next pod, green to the entrance. They update as you drag.</p>}
            <div className="border-t border-gray-100 pt-2 space-y-1.5">
              <label className="text-[13px] flex items-center gap-2"><input type="checkbox" checked={magnet} onChange={(e) => setMagnet(e.target.checked)} /> Click pods onto their neighbours</label>
              <label className="text-[13px] flex items-center gap-2"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show the gap between every pod</label>
            </div>
          </div>
        )}

        {rtab === 'arrange' && (
          <div className="space-y-3">
            <p className="text-[14px] font-semibold flex items-center gap-1.5"><Wand2 className="w-4 h-4" /> Arrange everything for me</p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-[13px]">Space in front of doors (ft)<input className={cn(num, 'block')} type="number" min={2.5} max={8} step={0.5} value={aisleFt} onChange={(e) => setAisleFt(Math.max(2.5, Number(e.target.value) || 3))} /></label>
              <label className="text-[13px]">Gap in a row (mm)<input className={cn(num, 'block')} type="number" min={0} step={10} value={rowGap} onChange={(e) => setRowGap(Math.max(0, Number(e.target.value) || 0))} /></label>
              <label className="text-[13px]">Gap from walls (mm)<input className={cn(num, 'block')} type="number" min={0} step={100} value={gap} onChange={(e) => setGap(Number(e.target.value) || 0)} /></label>
            </div>
            <div className="rounded-lg border border-slate-200 p-2">
              <p className="text-[13px] font-semibold mb-1.5 flex items-center gap-1"><MoveHorizontal className="w-4 h-4" /> Horizontal pods (most common)</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => autoArrange('horizontal', true)} className={btn}>Two rows, one shared aisle</button>
                <button onClick={() => autoArrange('horizontal', false)} className={btn}>One row per aisle</button>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-2">
              <p className="text-[13px] font-semibold mb-1.5 flex items-center gap-1"><MoveVertical className="w-4 h-4" /> Vertical pods (door on the short end)</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => autoArrange('vertical', true)} className={btn}>Two rows, one shared aisle</button>
                <button onClick={() => autoArrange('vertical', false)} className={btn}>One row per aisle</button>
              </div>
            </div>
            <p className="text-[12px] text-slate-500">Guests need 2.5 to 3 ft free in front of every door, so the space is never set below 2.5 ft. A shared aisle fits the most pods: the second row is turned around so both rows open onto the same aisle. You can still drag or turn any pod afterwards.</p>
          </div>
        )}

        {rtab === 'place' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-[14px] font-semibold mb-2">Pods not placed yet ({trayItems.length})</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[13px] text-slate-600">Drop as</span>
                <div className="inline-flex bg-gray-100 rounded-xl p-1" role="group" aria-label="Direction of a dropped pod">
                  <button onClick={() => setDropOrient('horizontal')} aria-pressed={dropOrient === 'horizontal'} className={cn('min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1', dropOrient === 'horizontal' ? 'bg-primary-600 text-white' : 'text-slate-600')}><MoveHorizontal className="w-4 h-4" /> Horizontal</button>
                  <button onClick={() => setDropOrient('vertical')} aria-pressed={dropOrient === 'vertical'} className={cn('min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1', dropOrient === 'vertical' ? 'bg-primary-600 text-white' : 'text-slate-600')}><MoveVertical className="w-4 h-4" /> Vertical</button>
                </div>
              </div>
              {trayItems.length > 0 && placedPods.length > 0 && (
                <div className="rounded-lg border border-slate-200 p-2 mb-2">
                  <p className="text-[12px] text-slate-600 mb-1.5">Fill the free floor with the pods left, without moving the ones already placed:</p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => autoArrange('horizontal', true, true)} className={btn}>Horizontal, shared aisle</button>
                    <button onClick={() => autoArrange('vertical', true, true)} className={btn}>Vertical, shared aisle</button>
                  </div>
                </div>
              )}
              {trayItems.length === 0 ? <p className="text-[13px] text-slate-500">Every pod on this floor is on the plan.</p> : (
                <>
                  <p className="text-[12px] text-slate-500 mb-2">Drag a pod onto the plan. A double-deck set takes one spot for 2 pods.</p>
                  <div className="flex flex-wrap gap-2">
                    {trayItems.map((it) => (
                      <div key={it.key} onPointerDown={(e) => startDrag(e, it, true)}
                        className="touch-none select-none cursor-grab min-w-[64px] px-3 py-2 rounded-lg border-2 border-dashed border-primary-600 bg-white text-primary-700 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={dropOrient === 'horizontal' ? '/hall-assets/abs-flagship-real.webp' : '/hall-assets/abs-flagship.webp'} alt={`${dropOrient} pod`} className="w-12 h-12 object-cover rounded mx-auto mb-1" draggable={false} />
                        <b className="text-[14px]">{it.name}</b>
                        <div className="text-[11px] font-semibold text-slate-700">{it.podType === 'king' ? 'King' : it.podType === 'double' ? 'Double' : 'Single'}</div>
                        <div className="text-[11px] text-slate-500">{it.seats.length > 1 ? 'Double-deck' : 'Mono-layer'} · {dropOrient === 'horizontal' ? 'Horizontal' : 'Vertical'}</div>
                        {it.podType === 'king' && dropOrient === 'vertical' && <div className="text-[10px] text-amber-700">King pods are usually horizontal</div>}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div>
              <h3 className="text-[14px] font-semibold mb-2">Add to floor {floor}</h3>
              <div className="flex flex-wrap gap-2">
                {AMENITIES.map((a) => (
                  <button key={a.kind} onClick={() => addAmenity(a)} className={btn}>{a.name} <span className="text-[11px] font-normal text-slate-500">{(a.w / 1000).toFixed(1)} × {(a.l / 1000).toFixed(1)} m</span></button>
                ))}
              </div>
              <p className="text-[12px] text-slate-500 mt-1">The item appears near the top left. Drag it to where it stands. Stairs, lift, reception, washroom, lockers, sofa, table and doors show in 3D with their real models.</p>
            </div>
          </div>
        )}
      </aside>

      {drag?.fromTray && dragItem && (
        <div className="fixed z-50 pointer-events-none rounded-md border-2 border-primary-600 bg-primary-600/80 text-white flex items-center justify-center font-bold text-[13px]"
          style={{ left: drag.cx - (ghost.w * scale) / 2, top: drag.cy - (ghost.l * scale) / 2, width: ghost.w * scale, height: ghost.l * scale }}>
          {dragItem.name}
        </div>
      )}
    </div>
  );
}
