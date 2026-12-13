'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import m from './HallSeatMap.module.css';
import Hall3D from './Hall3D';

export type HallSeat = {
  id: string;
  row: string;
  col: number | null;
  deck: 'upper' | 'lower';
  label: string;
  podType: 'single' | 'double' | 'king';
  tag?: string | null;
  hourlyRate: number;
  floor: number;
  amenities: string[];
  status: 'available' | 'booked' | 'held' | 'blocked';
  holdUntil?: string;
};

export type HallInfo = {
  widthMm: number;
  depthMm: number;
  ceilingMm: number;
  entrySide: 'top' | 'bottom' | 'left' | 'right';
  objects: any[];
} | null;

type Props = {
  hotelId: string;
  checkInISO: string;
  checkOutISO: string;
  selectedIds: string[];
  onChange: (seats: HallSeat[]) => void;
  onLoaded?: (count: number, hall: HallInfo, seats: HallSeat[]) => void;
  maxSeats?: number;
};

export default function HallSeatMap({ hotelId, checkInISO, checkOutISO, selectedIds, onChange, onLoaded, maxSeats = 8 }: Props) {
  const [seats, setSeats] = useState<HallSeat[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [deck, setDeck] = useState<'lower' | 'upper'>('lower');
  const [floor, setFloor] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [view, setView] = useState<'map' | '3d'>('map');
  const [hall, setHall] = useState<HallInfo>(null);

  useEffect(() => {
    let live = true;
    setLoading(true);
    api
      .get<any>(`/api/v1/hotels/${encodeURIComponent(hotelId)}/layout?checkIn=${encodeURIComponent(checkInISO)}&checkOut=${encodeURIComponent(checkOutISO)}`)
      .then((res) => {
        if (!live) return;
        const list: HallSeat[] = res.data?.pods || [];
        setSeats(list);
        setHall(res.data?.hall || null);
        onLoaded?.(list.length, res.data?.hall || null, list);
        const free = new Set(list.filter((s) => s.status === 'available').map((s) => s.id));
        const keep = list.filter((s) => selectedIds.includes(s.id) && free.has(s.id));
        if (keep.length !== selectedIds.length) onChange(keep);
      })
      .catch(() => live && setSeats(null))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId, checkInISO, checkOutISO]);

  const floors = useMemo(() => [...new Set((seats || []).map((s) => s.floor))].sort((a, b) => a - b), [seats]);
  const activeFloor = floor ?? floors[0] ?? 1;
  const hasUpper = useMemo(() => (seats || []).some((s) => s.deck === 'upper'), [seats]);

  const rows = useMemo(() => {
    const map = new Map<string, HallSeat[]>();
    for (const s of seats || []) {
      if (s.floor !== activeFloor || s.deck !== deck) continue;
      map.set(s.row, [...(map.get(s.row) || []), s]);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([row, list]) => ({ row, list: list.sort((a, b) => (a.col ?? 0) - (b.col ?? 0)) }));
  }, [seats, activeFloor, deck]);

  function toggle(seat: HallSeat) {
    if (seat.status !== 'available') {
      setNote(
        seat.status === 'held'
          ? 'Someone is paying for this pod right now. It frees up if they do not finish.'
          : seat.status === 'booked'
          ? 'This pod is booked for the chosen time.'
          : 'This pod is not open for booking.'
      );
      return;
    }
    setNote('');
    const picked = (seats || []).filter((s) => selectedIds.includes(s.id));
    if (selectedIds.includes(seat.id)) return onChange(picked.filter((s) => s.id !== seat.id));
    if (picked.length >= maxSeats) return setNote(`You can book up to ${maxSeats} pods at once.`);
    onChange([...picked, seat]);
  }

  if (loading && !seats) return <p className={m.hint}>Loading the pod map…</p>;
  if (!seats || seats.length === 0) return null;

  const free = seats.filter((s) => s.floor === activeFloor && s.status === 'available').length;
  const taken = seats.filter((s) => s.floor === activeFloor && (s.status === 'booked' || s.status === 'held')).length;

  return (
    <div className={m.wrap}>
      <div className={m.controls}>
        {floors.length > 1 && (
          <div className={m.seg} role="tablist" aria-label="Floor">
            {floors.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={activeFloor === f} className={activeFloor === f ? m.segOn : ''} onClick={() => setFloor(f)}>
                Floor {f}
              </button>
            ))}
          </div>
        )}
        <div className={m.seg} role="tablist" aria-label="View">
          <button type="button" role="tab" aria-selected={view === 'map'} className={view === 'map' ? m.segOn : ''} onClick={() => setView('map')}>Seat map</button>
          <button type="button" role="tab" aria-selected={view === '3d'} className={view === '3d' ? m.segOn : ''} onClick={() => setView('3d')}>3D hall</button>
        </div>
        {view === 'map' && hasUpper && (
          <div className={m.seg} role="tablist" aria-label="Bunk level">
            {(['lower', 'upper'] as const).map((d) => (
              <button key={d} type="button" role="tab" aria-selected={deck === d} className={deck === d ? m.segOn : ''} onClick={() => setDeck(d)}>
                {d === 'lower' ? 'Lower bunks' : 'Upper bunks'}
              </button>
            ))}
          </div>
        )}
      </div>

      <ul className={m.legend} aria-label="Legend">
        <li><i className={m.avail} /> Available</li>
        <li><i className={m.sel} /> Selected</li>
        <li><i className={m.booked} /> Booked</li>
        <li><i className={m.held} /> Held</li>
        <li><i className={m.blocked} /> Blocked</li>
      </ul>

      {view === '3d' && (
        <Hall3D seats={seats.filter((x) => x.floor === activeFloor)} hall={hall} selectedIds={selectedIds} onToggle={toggle} />
      )}

      {view === 'map' && (
      <div className={m.hall}>
        <div className={m.door}>Entrance</div>
        {rows.length === 0 && <p className={m.hint}>No {deck} bunks on this floor.</p>}
        {rows.map(({ row, list }) => (
          <div key={row} className={m.row}>
            <span className={m.rowLabel}>{row}</span>
            <div className={m.cells}>
              {list.map((s) => {
                const sel = selectedIds.includes(s.id);
                const cls = [m.cell, sel ? m.cSel : m[`c_${s.status}`], s.podType !== 'single' ? m.wide : ''].join(' ');
                return (
                  <button key={s.id} type="button" className={cls} onClick={() => toggle(s)} aria-pressed={sel} aria-label={`Pod ${s.label}, ${sel ? 'selected' : s.status}, Rs ${s.hourlyRate} per hour`} title={`${s.label} · ₹${s.hourlyRate}/hr`}>
                    <b>{s.label.replace(/-[UL]$/, '')}</b>
                    {s.tag === 'women_only' ? <small>Women</small> : s.podType !== 'single' ? <small>{s.podType}</small> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      )}

      <p className={m.hint}>{free} free, {taken} taken for this time. Tap pods to pick one or several.</p>
      {note && <p className={m.warn} role="status">{note}</p>}
    </div>
  );
}
