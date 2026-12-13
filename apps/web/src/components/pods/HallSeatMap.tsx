'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import m from './HallSeatMap.module.css';
import Hall3D from './Hall3D';
import Hall2D from './Hall2D';
import type { HallInfo, HallSeat } from '@/lib/hallScene';
import { podTypeName, seatCapacity, applyPodSizes } from '@/lib/hallCatalog';

export type { HallSeat, HallInfo };

type Props = {
  hotelId: string;
  checkInISO: string;
  checkOutISO: string;
  selectedIds: string[];
  onChange: (seats: HallSeat[]) => void;
  onLoaded?: (count: number, hall: HallInfo, seats: HallSeat[]) => void;
  maxSeats?: number;
  /** Lock the view (used inside the mobile app, which has its own switch). */
  view?: 'plan' | '3d' | 'map';
  initialFloor?: number;
  /** 3D stage height in px */
  stageHeight?: number;
};

export default function HallSeatMap({ hotelId, checkInISO, checkOutISO, selectedIds, onChange, onLoaded, maxSeats = 8, view: lockedView, initialFloor, stageHeight }: Props) {
  const [seats, setSeats] = useState<HallSeat[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [deck, setDeck] = useState<'lower' | 'upper'>('lower');
  const [floor, setFloor] = useState<number | null>(initialFloor ?? null);
  const [note, setNote] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'single' | 'double' | 'king'>('all');
  const [viewState, setView] = useState<'plan' | '3d' | 'map'>('plan');
  const view = lockedView ?? viewState;
  const [hall, setHall] = useState<HallInfo>(null);
  const [halls, setHalls] = useState<Record<string, HallInfo>>({});

  useEffect(() => {
    let live = true;
    setLoading(true);
    api
      .get<any>(`/api/v1/hotels/${encodeURIComponent(hotelId)}/layout?checkIn=${encodeURIComponent(checkInISO)}&checkOut=${encodeURIComponent(checkOutISO)}`)
      .then((res) => {
        if (!live) return;
        const list: HallSeat[] = res.data?.pods || [];
        applyPodSizes(res.data?.podSizes);
        setSeats(list);
        setHall(res.data?.hall || null);
        setHalls(res.data?.halls || {});
        // the owner has not placed any pod on the plan: the plan would be a guess, so open the list first
        const all = [res.data?.hall, ...Object.values(res.data?.halls || {})] as any[];
        const anyPlaced = all.some((h) => Array.isArray(h?.objects) && h.objects.some((o: any) => o?.kind === 'pod'));
        if (!anyPlaced && list.length) setView('map');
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
  // every floor has its own hall size and plan; older data has one plan shared by all floors
  const floorHall: HallInfo = useMemo(() => {
    const h = halls[String(activeFloor)] || hall;
    return h ? { ...h, floor: activeFloor } : null;
  }, [halls, hall, activeFloor]);
  const types = useMemo(() => (['single', 'double', 'king'] as const).filter((t) => (seats || []).some((s) => s.podType === t)), [seats]);
  const typeInfo = useMemo(
    () =>
      types.map((t) => {
        const of = (seats || []).filter((s) => s.podType === t);
        const open = of.filter((s) => s.status === 'available');
        return { t, cap: Math.max(...of.map((s) => seatCapacity(s))), free: open.length, from: Math.min(...(open.length ? open : of).map((s) => s.hourlyRate)) };
      }),
    [types, seats]
  );
  function chooseType(t: 'all' | 'single' | 'double' | 'king') {
    setTypeFilter(t);
    setNote('');
    if (t !== 'all') {
      const picked = (seats || []).filter((s) => selectedIds.includes(s.id));
      const keep = picked.filter((s) => s.podType === t);
      if (keep.length !== picked.length) onChange(keep);
    }
  }
  const dim = typeFilter === 'all' ? undefined : (s: HallSeat) => s.podType !== typeFilter;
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
    if (typeFilter !== 'all' && seat.podType !== typeFilter) {
      setNote(`You chose ${podTypeName(typeFilter)} pods. Pick "All types" to book another kind.`);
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
      {types.length > 1 && (
        <div className={m.types} role="radiogroup" aria-label="Pod type">
          <button type="button" role="radio" aria-checked={typeFilter === 'all'} className={`${m.typeCard} ${typeFilter === 'all' ? m.typeOn : ''}`} onClick={() => chooseType('all')}>
            <strong>All types</strong>
            <small>{(seats || []).filter((s) => s.status === 'available').length} free</small>
          </button>
          {typeInfo.map((ti) => (
            <button key={ti.t} type="button" role="radio" aria-checked={typeFilter === ti.t} className={`${m.typeCard} ${typeFilter === ti.t ? m.typeOn : ''}`} onClick={() => chooseType(ti.t)}>
              <strong>{podTypeName(ti.t)}</strong>
              <small>{ti.cap === 1 ? '1 guest' : `up to ${ti.cap}`} · from ₹{ti.from}/hr</small>
            </button>
          ))}
        </div>
      )}

      <div className={m.controls}>
        {floors.length > 1 && (
          <div className={m.seg} role="tablist" aria-label="Floor">
            {floors.map((f) => (
              <button key={f} type="button" role="tab" aria-label={`Floor ${f}`} aria-selected={activeFloor === f} className={activeFloor === f ? m.segOn : ''} onClick={() => setFloor(f)}>
                <span className={m.long}>Floor </span><span className={m.short}>F</span>{f}
              </button>
            ))}
          </div>
        )}
        {!lockedView && <div className={m.seg} role="tablist" aria-label="View">
          <button type="button" role="tab" aria-label="2D plan" aria-selected={view === 'plan'} className={view === 'plan' ? m.segOn : ''} onClick={() => setView('plan')}>2D</button>
          <button type="button" role="tab" aria-label="3D hall" aria-selected={view === '3d'} className={view === '3d' ? m.segOn : ''} onClick={() => setView('3d')}>3D</button>
          <button type="button" role="tab" aria-selected={view === 'map'} className={view === 'map' ? m.segOn : ''} onClick={() => setView('map')}>List</button>
        </div>}
        {view !== '3d' && hasUpper && (
          <div className={m.seg} role="tablist" aria-label="Bunk level">
            {(['lower', 'upper'] as const).map((d) => (
              <button key={d} type="button" role="tab" aria-label={d === 'lower' ? 'Lower bunks' : 'Upper bunks'} aria-selected={deck === d} className={deck === d ? m.segOn : ''} onClick={() => setDeck(d)}>
                {d === 'lower' ? 'Lower' : 'Upper'}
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

      {view === 'plan' && (
        <Hall2D seats={seats} hall={floorHall} floor={activeFloor} deck={deck} selectedIds={selectedIds} onToggle={toggle} dim={dim} />
      )}

      {view === '3d' && (
        <Hall3D seats={seats} hall={floorHall} floor={activeFloor} selectedIds={selectedIds} onToggle={toggle} height={stageHeight} />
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
                const cls = [m.cell, sel ? m.cSel : m[`c_${s.status}`], s.podType !== 'single' ? m.wide : '', dim && dim(s) ? m.faded : ''].join(' ');
                return (
                  <button key={s.id} type="button" className={cls} onClick={() => toggle(s)} aria-pressed={sel} aria-label={`Pod ${s.label}, ${sel ? 'selected' : s.status}, Rs ${s.hourlyRate} per hour`} title={`${s.label} · ₹${s.hourlyRate}/hr`}>
                    <b>{s.label.replace(/-[UL]$/, '')}</b>
                    {s.tag === 'women_only' ? <small>Women</small> : s.podType !== 'single' ? <small>{podTypeName(s.podType)} ×{seatCapacity(s)}</small> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      )}

      {selectedIds.length > 0 && (
        <div className={m.chips} aria-label="Pods you picked">
          {(seats || []).filter((s) => selectedIds.includes(s.id)).map((s) => (
            <button key={s.id} type="button" className={m.chip} onClick={() => toggle(s)} aria-label={`Remove pod ${s.label}`}>
              {s.label} · {podTypeName(s.podType)} · ₹{s.hourlyRate}/hr <span aria-hidden>✕</span>
            </button>
          ))}
          <button type="button" className={m.chipClear} onClick={() => { setNote(''); onChange([]); }}>Clear all</button>
          <span className={m.cap}>Fits up to {(seats || []).filter((s) => selectedIds.includes(s.id)).reduce((a, s) => a + seatCapacity(s), 0)} guests</span>
        </div>
      )}
      <p className={m.hint}>{free} free, {taken} taken for this time. Tap to pick or remove. Up to {maxSeats} pods.</p>
      {note && <p className={m.warn} role="status">{note}</p>}
    </div>
  );
}
