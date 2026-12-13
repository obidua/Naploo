'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { HallSeat, HallInfo } from './HallSeatMap';
import h from './Hall3D.module.css';

// Real pod footprints in millimetres (same numbers as the pod catalogue): length 2060, width by type.
const POD_LEN = 2060;
const POD_W: Record<string, number> = { single: 1140, double: 1580, king: 1950 };
const AISLE_X = 350; // gap between pods in a row
const AISLE_Y = 1300; // walking aisle between rows
const MARGIN = 1500;
const LOWER_H = 1050;
const UPPER_Z = 1300;
const UPPER_H = 1000;

type Box = { id: string; seat: HallSeat; x: number; y: number; w: number; l: number; z: number; ht: number };

export default function Hall3D({ seats, hall, selectedIds, onToggle }: { seats: HallSeat[]; hall: HallInfo; selectedIds: string[]; onToggle: (s: HallSeat) => void }) {
  const [rx, setRx] = useState(55);
  const [rz, setRz] = useState(-25);
  const stageRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 700, h: 520 });
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const [zoom, setZoom] = useState(1);
  const drag = useRef<{ x: number; y: number; rx: number; rz: number } | null>(null);

  const { boxes, W, D } = useMemo(() => {
    // Rows run front to back, columns left to right. Pods in a column share a footprint (upper over lower).
    const rowNames = [...new Set(seats.map((s) => `${s.floor}|${s.row}`))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const maxW = Math.max(...seats.map((s) => POD_W[s.podType] || POD_W.single), POD_W.single);
    const out: Box[] = [];
    let maxX = 0;
    rowNames.forEach((rk, ri) => {
      const inRow = seats.filter((s) => `${s.floor}|${s.row}` === rk);
      const cols = [...new Set(inRow.map((s) => s.col ?? 0))].sort((a, b) => a - b);
      let cx = MARGIN;
      cols.forEach((c) => {
        const group = inRow.filter((s) => (s.col ?? 0) === c);
        const w = Math.max(...group.map((s) => POD_W[s.podType] || POD_W.single));
        for (const s of group) {
          out.push({ id: s.id, seat: s, x: cx, y: MARGIN + ri * (POD_LEN + AISLE_Y), w, l: POD_LEN, z: s.deck === 'upper' ? UPPER_Z : 0, ht: s.deck === 'upper' ? UPPER_H : LOWER_H });
        }
        cx += w + AISLE_X;
      });
      maxX = Math.max(maxX, cx - AISLE_X);
    });
    // pods the partner placed on the plan keep their exact spot and turn
    const placed = new Map<string, any>();
    for (const o of hall?.objects || []) if (o?.kind === 'pod' && o.refId) placed.set(o.refId, o);
    if (placed.size > 0) {
      for (const b of out) {
        const o = placed.get(b.id);
        if (!o) continue;
        const turned = o.rotation === 90 || o.rotation === 270;
        const w = o.wMm || b.w, l = o.dMm || b.l;
        b.x = o.x; b.y = o.y; b.w = turned ? l : w; b.l = turned ? w : l;
      }
      if (out.every((b) => placed.has(b.id))) { maxX = 0; for (const b of out) maxX = Math.max(maxX, b.x + b.w); maxX -= MARGIN; }
    }
    const allPlaced = placed.size > 0 && out.every((b) => placed.has(b.id));
    const needW = allPlaced ? 0 : maxX + MARGIN;
    const needD = allPlaced ? 0 : MARGIN * 2 + rowNames.length * POD_LEN + Math.max(0, rowNames.length - 1) * AISLE_Y;
    void maxW;
    return { boxes: out, W: Math.max(needW, hall?.widthMm || 0), D: Math.max(needD, hall?.depthMm || 0) };
  }, [seats, hall]);

  // px per mm: the hall fills the stage whatever the screen size
  const s = (0.9 * Math.min(box.w, box.h * 1.5)) / Math.max(Math.hypot(W, D), 1);
  const px = (mm: number) => mm * s;

  function down(e: React.PointerEvent) {
    drag.current = { x: e.clientX, y: e.clientY, rx, rz };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    setRz(d.rz + (e.clientX - d.x) * 0.4);
    setRx(Math.min(85, Math.max(0, d.rx - (e.clientY - d.y) * 0.3)));
  }
  const up = () => { drag.current = null; };

  const color = (b: Box) => {
    if (selectedIds.includes(b.id)) return 'sel';
    return b.seat.status;
  };

  return (
    <div className={h.wrap}>
      <div ref={stageRef} className={h.stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="3D hall view. Drag to rotate.">
        <div className={h.scene} style={{ width: px(W), height: px(D), transform: `scale(${zoom}) rotateX(${rx}deg) rotateZ(${rz}deg)` }}>
          <div className={h.floor} style={{ width: px(W), height: px(D) }}>
            <span className={h.doorLabel}>Entrance</span>
          </div>
          {boxes.map((b) => {
            const wpx = px(b.w), lpx = px(b.l), hpx = px(b.ht);
            return (
              <div
                key={b.id}
                className={`${h.box} ${h[color(b)]}`}
                style={{ width: wpx, height: lpx, transform: `translate3d(${px(b.x)}px, ${px(b.y)}px, ${px(b.z)}px)` }}
                onClick={(e) => { e.stopPropagation(); onToggle(b.seat); }}
                title={`${b.seat.label} · ${b.seat.podType} · ₹${b.seat.hourlyRate}/hr`}
              >
                <i className={h.top} style={{ transform: `translateZ(${hpx}px)` }}><b style={{ fontSize: Math.max(9, Math.min(15, wpx * 0.34)) }}>{b.seat.label.replace(/-[UL]$/, '')}<small> {b.seat.deck === 'upper' ? 'U' : 'L'}</small></b></i>
                <i className={h.front} style={{ width: wpx, height: hpx, transform: `translateY(${lpx}px) rotateX(90deg)`, transformOrigin: 'top' }} />
                <i className={h.back} style={{ width: wpx, height: hpx, transform: `rotateX(90deg)`, transformOrigin: 'top' }} />
                <i className={h.left} style={{ width: hpx, height: lpx, transform: `rotateY(-90deg)`, transformOrigin: 'left' }} />
                <i className={h.right} style={{ width: hpx, height: lpx, transform: `translateX(${wpx}px) rotateY(-90deg)`, transformOrigin: 'left' }} />
              </div>
            );
          })}
        </div>
      </div>
      <div className={h.bar}>
        <span>Hall {(W / 1000).toFixed(1)} m × {(D / 1000).toFixed(1)} m, pods drawn to scale. Drag to turn, tap a pod to pick it.</span>
        <label>Zoom <input type="range" min={0.6} max={1.6} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
        <button type="button" onClick={() => { setRx(0); setRz(0); setZoom(1); }}>Top view</button>
        <button type="button" onClick={() => { setRx(55); setRz(-25); setZoom(1); }}>Angled view</button>
      </div>
    </div>
  );
}
