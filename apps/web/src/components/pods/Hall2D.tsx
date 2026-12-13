'use client';

/**
 * Top-down plan of one floor, drawn to scale from the owner's saved layout.
 * A footprint holds an upper and a lower bunk; `deck` chooses which one a tap picks.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { podTypeName, seatCapacity } from '@/lib/hallCatalog';
import { buildScene, type HallInfo, type HallScene, type HallSeat, type ScenePod } from '@/lib/hallScene';
import { STATUS_COLOR, amenityDef, doorSideOf } from '@/lib/hallCatalog';

type Props = {
  seats: HallSeat[];
  hall: HallInfo;
  floor?: number;
  deck: 'upper' | 'lower';
  selectedIds: string[];
  onToggle: (s: HallSeat) => void;
  scene?: HallScene;
  /** pods this returns true for are faded (used by the pod-type filter) */
  dim?: (s: HallSeat) => boolean;
};

export default function Hall2D({ seats, hall, floor, deck, selectedIds, onToggle, scene, dim }: Props) {
  const dimmed = (s: HallSeat) => !!dim && dim(s);
  const built = useMemo(() => scene ?? buildScene(seats, hall, floor ?? seats[0]?.floor ?? 1), [scene, seats, hall, floor]);
  const wrap = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(640);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCw(Math.max(260, el.clientWidth)));
    ro.observe(el);
    setCw(Math.max(260, el.clientWidth));
    return () => ro.disconnect();
  }, []);
  const k = cw / built.W;
  const ch = built.D * k;

  const seatFor = (p: ScenePod) => p.seats.find((s) => s.deck === deck) || p.seats[0];
  const fontFor = (p: ScenePod) => Math.max(9, Math.min(15, Math.min(p.w, p.l) * k * 0.34));

  return (
    <div ref={wrap} style={{ width: '100%' }}>
      <div
        style={{
          position: 'relative', width: cw, height: ch, borderRadius: 10, border: '2px solid #94a3b8', background: '#faf8f2', overflow: 'hidden', touchAction: 'manipulation',
          backgroundImage: 'linear-gradient(#0000000d 1px, transparent 1px), linear-gradient(90deg, #0000000d 1px, transparent 1px)', backgroundSize: `${1000 * k}px ${1000 * k}px`,
        }}
      >
        <span
          style={{
            position: 'absolute', background: '#004d3b', color: '#fff', fontSize: 11, fontWeight: 700, padding: '1px 8px', borderRadius: 4,
            ...(built.entry === 'top' ? { top: 0, left: '50%', transform: 'translateX(-50%)' } : built.entry === 'left' ? { left: 0, top: '50%', transform: 'translateY(-50%)' } : built.entry === 'right' ? { right: 0, top: '50%', transform: 'translateY(-50%)' } : { bottom: 0, left: '50%', transform: 'translateX(-50%)' }),
          }}
        >
          Entrance
        </span>

        {built.amenities.map((a) => (
          <div key={a.id} title={a.name} style={{ position: 'absolute', left: a.x * k, top: a.y * k, width: a.w * k, height: a.l * k, background: '#e2e8f0', border: '1.5px solid #94a3b8', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(8, Math.min(12, Math.min(a.w, a.l) * k * 0.3)), color: '#475569', textAlign: 'center', overflow: 'hidden', lineHeight: 1.05 }}>
            {amenityDef(a.kind)?.name || a.name}
          </div>
        ))}

        {built.pods.map((p) => {
          const seat = seatFor(p);
          const sel = p.seats.some((s) => selectedIds.includes(s.id) && s.deck === seat.deck);
          const anySel = p.seats.some((s) => selectedIds.includes(s.id));
          const fill = sel ? STATUS_COLOR.selected : STATUS_COLOR[seat.status];
          const textColor = sel ? '#fff' : seat.status === 'available' ? '#064e3b' : '#3b0a0a';
          const door = doorSideOf(p.rot);
          const doorBar = door === 'up' ? { top: 0, left: '22%', right: '22%', height: 3 } : { bottom: 0, left: '22%', right: '22%', height: 3 };
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => onToggle(seat)}
              aria-pressed={sel}
              aria-label={`Pod ${seat.label}, ${podTypeName(seat.podType)}, up to ${seatCapacity(seat)} guest${seatCapacity(seat) > 1 ? 's' : ''}, ${sel ? 'selected' : seat.status}, Rs ${seat.hourlyRate} per hour`}
              title={`${seat.label} · ${podTypeName(seat.podType)} · up to ${seatCapacity(seat)} guest${seatCapacity(seat) > 1 ? 's' : ''} · ₹${seat.hourlyRate}/hr`}
              style={{
                position: 'absolute', left: p.x * k, top: p.y * k, width: p.w * k, height: p.l * k, borderRadius: 6, padding: 0, cursor: seat.status === 'available' ? 'pointer' : 'not-allowed',
                background: fill, opacity: dimmed(seat) ? 0.25 : sel || seat.status === 'available' ? 1 : 0.8, border: sel ? '3px solid #facc15' : anySel ? '2px dashed #004d3b' : '2px solid rgba(0,0,0,.25)', boxShadow: sel ? '0 0 0 2px #004d3b, 0 4px 10px rgba(0,77,59,.35)' : undefined, zIndex: sel ? 2 : 1, color: textColor,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1, fontSize: fontFor(p), fontWeight: 700, overflow: 'hidden',
              }}
            >
              <span style={{ position: 'absolute', background: 'rgba(0,0,0,.55)', borderRadius: 2, ...doorBar }} />
              {seat.label.replace(/-[UL]$/, '')}
              {p.seats.length > 1 && <small style={{ fontSize: Math.max(7, fontFor(p) * 0.65), fontWeight: 600, opacity: 0.85 }}>{seat.deck === 'upper' ? 'upper' : 'lower'}</small>}
              {seat.tag === 'women_only' && <small style={{ fontSize: Math.max(7, fontFor(p) * 0.6) }}>Women</small>}
              {Math.min(p.w, p.l) * k > 44 && (
                <small style={{ fontSize: Math.max(7, fontFor(p) * 0.6), fontWeight: 700, opacity: 0.9 }}>
                  {seat.status === 'available' ? `₹${seat.hourlyRate}` : seat.status === 'booked' ? 'Booked' : seat.status === 'held' ? 'Held' : 'Closed'}
                </small>
              )}
              {seatCapacity(seat) > 1 && <span aria-hidden style={{ position: 'absolute', top: 2, left: 3, fontSize: Math.max(8, fontFor(p) * 0.6), fontWeight: 800, opacity: 0.9 }}>×{seatCapacity(seat)}</span>}
              {sel && <span aria-hidden style={{ position: 'absolute', top: 2, right: 2, width: 16, height: 16, borderRadius: 999, background: '#facc15', color: '#004d3b', fontSize: 11, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</span>}
            </button>
          );
        })}
      </div>
      <p style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
        Hall {(built.W / 1000).toFixed(1)} m × {(built.D / 1000).toFixed(1)} m, one grid square is 1 m. The dark bar on a pod is its door.
        {!built.hasPlan ? ' The owner has not placed the pods yet, so they are shown in simple rows.' : ''}
      </p>
    </div>
  );
}
