import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { Spacing, FontSize } from '@/theme';
import { hallApi } from '@/services/api';

// Pod footprints in millimetres, same numbers as the website plan: length 2060, width by type.
const POD_LEN = 2060;
const POD_W: Record<string, number> = { single: 1140, double: 1580, king: 1950 };
const AISLE_X = 350;
const AISLE_Y = 1300;
const MARGIN = 1500;
const PLAN_MIN_POD_PX = 38; // pods never get smaller than a comfortable tap target; the plan scrolls instead

export const podTypeName = (t: string) => (t === 'king' ? 'King' : t === 'double' ? 'Double' : 'Single');
/** guests one pod fits: the owner's number, else single 1, double 2, king 3 */
export const seatCapacity = (s: { podType: string; occupancy?: number }) => s.occupancy ?? (s.podType === 'king' ? 3 : s.podType === 'double' ? 2 : 1);

export type HallSeat = {
  id: string;
  row: string;
  col: number | null;
  deck: 'upper' | 'lower';
  label: string;
  podType: 'single' | 'double' | 'king';
  occupancy?: number;
  tag?: string | null;
  hourlyRate: number;
  floor: number;
  amenities: string[];
  status: 'available' | 'booked' | 'held' | 'blocked';
};

type Props = {
  hotelId: string;
  checkInISO: string;
  checkOutISO: string;
  selectedIds: string[];
  onChange: (seats: HallSeat[]) => void;
  maxSeats?: number;
  onLoaded?: (count: number) => void;
};

const W = Dimensions.get('window').width;

export function HallSeatMap({ hotelId, checkInISO, checkOutISO, selectedIds, onChange, maxSeats = 8, onLoaded }: Props) {
  const { colors } = useTheme();
  const [seats, setSeats] = useState<HallSeat[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [deck, setDeck] = useState<'lower' | 'upper'>('lower');
  const [floor, setFloor] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'single' | 'double' | 'king'>('all');
  const [view, setView] = useState<'plan' | 'grid'>('plan');
  const [hallRes, setHallRes] = useState<{ hall: any; halls: Record<string, any> | null }>({ hall: null, halls: null });

  useEffect(() => {
    let live = true;
    setLoading(true);
    hallApi
      .layout(hotelId, checkInISO, checkOutISO)
      .then((r: any) => {
        if (!live) return;
        const list: HallSeat[] = r?.pods || [];
        setSeats(list);
        setHallRes({ hall: r?.hall || null, halls: r?.halls || null });
        onLoaded?.(list.length);
        // Drop selections that are no longer free for the new time window.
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

  const counts = useMemo(() => {
    const c = { available: 0, booked: 0, held: 0, blocked: 0 };
    (seats || []).filter((s) => s.floor === activeFloor).forEach((s) => (c[s.status] += 1));
    return c;
  }, [seats, activeFloor]);

  const typeInfo = useMemo(() => {
    const out: { t: 'single' | 'double' | 'king'; cap: number; from: number }[] = [];
    for (const t of ['single', 'double', 'king'] as const) {
      const of = (seats || []).filter((s) => s.podType === t);
      if (!of.length) continue;
      const open = of.filter((s) => s.status === 'available');
      out.push({ t, cap: Math.max(...of.map(seatCapacity)), from: Math.min(...(open.length ? open : of).map((s) => s.hourlyRate)) });
    }
    return out;
  }, [seats]);

  const chooseType = (t: 'all' | 'single' | 'double' | 'king') => {
    setTypeFilter(t);
    setNote('');
    if (t !== 'all') {
      const picked = (seats || []).filter((s) => selectedIds.includes(s.id));
      const keep = picked.filter((s) => s.podType === t);
      if (keep.length !== picked.length) onChange(keep);
    }
  };

  const toggle = (seat: HallSeat) => {
    if (typeFilter !== 'all' && seat.podType !== typeFilter) {
      setNote(`You chose ${podTypeName(typeFilter)} pods. Pick "All types" to book another kind.`);
      return;
    }
    if (seat.status !== 'available') {
      setNote(seat.status === 'held' ? 'Someone is paying for this pod right now. It frees up if they do not finish.' : seat.status === 'booked' ? 'This pod is booked for the chosen time.' : 'This pod is not open for booking.');
      return;
    }
    setNote('');
    const picked = (seats || []).filter((s) => selectedIds.includes(s.id));
    if (selectedIds.includes(seat.id)) return onChange(picked.filter((s) => s.id !== seat.id));
    if (picked.length >= maxSeats) {
      setNote(`You can book up to ${maxSeats} pods at once.`);
      return;
    }
    onChange([...picked, seat]);
  };

  // The saved plan for this floor. Older properties only have one shared plan, kept as floor 1.
  const scene = useMemo(() => buildScene(seats || [], hallRes.halls?.[String(activeFloor)] || hallRes.hall, activeFloor), [seats, hallRes, activeFloor]);
  const planOn = scene.pods.length > 0 && scene.hasPlan;
  const shownView = planOn ? view : 'grid';

  if (loading && !seats) return <ActivityIndicator color={colors.primary} style={{ marginVertical: Spacing.lg }} />;
  if (!seats || seats.length === 0) return null;

  const maxCols = Math.max(1, ...rows.map((r) => r.list.length));
  const cell = Math.max(40, Math.min(58, Math.floor((W - 120) / Math.max(4, Math.min(maxCols, 6)))));

  const styleFor = (s: HallSeat) => {
    const sel = selectedIds.includes(s.id);
    if (sel) return { bg: colors.primary, border: colors.primary, text: '#fff' };
    if (s.status === 'available') return { bg: colors.card, border: colors.primary, text: colors.primary };
    if (s.status === 'held') return { bg: '#fef3c7', border: '#f59e0b', text: '#92400e' };
    if (s.status === 'booked') return { bg: '#fee2e2', border: '#fca5a5', text: '#b91c1c' };
    return { bg: colors.surface, border: colors.border, text: colors.textTertiary };
  };

  const legend: { label: string; bg: string; border: string }[] = [
    { label: 'Available', bg: colors.card, border: colors.primary },
    { label: 'Selected', bg: colors.primary, border: colors.primary },
    { label: 'Booked', bg: '#fee2e2', border: '#fca5a5' },
    { label: 'Held', bg: '#fef3c7', border: '#f59e0b' },
    { label: 'Blocked', bg: colors.surface, border: colors.border },
  ];

  return (
    <View>
      {typeInfo.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: Spacing.sm }}>
          {([{ t: 'all' as const, title: 'All types', sub: `${counts.available} free` }, ...typeInfo.map((i) => ({ t: i.t, title: podTypeName(i.t), sub: `${i.cap === 1 ? '1 guest' : `up to ${i.cap}`} · from ₹${i.from}/hr` }))]).map((c) => {
            const on = typeFilter === c.t;
            return (
              <TouchableOpacity key={c.t} onPress={() => chooseType(c.t)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                style={[styles.typeCard, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.border }]}>
                <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 13 }}>{c.title}</Text>
                <Text style={{ color: on ? '#e1efe6' : colors.textSecondary, fontSize: 11 }}>{c.sub}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
      {floors.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: Spacing.sm }}>
          {floors.map((f) => (
            <TouchableOpacity
              key={f}
              onPress={() => setFloor(f)}
              style={[styles.chip, { backgroundColor: activeFloor === f ? colors.primary : 'transparent', borderColor: activeFloor === f ? colors.primary : colors.border }]}
            >
              <Text style={{ color: activeFloor === f ? '#fff' : colors.textSecondary, fontSize: FontSize.sm }}>Floor {f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {planOn && (
        <View style={[styles.segment, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {([['plan', 'Hall plan'], ['grid', 'List']] as const).map(([v, label]) => (
            <TouchableOpacity key={v} onPress={() => setView(v)} style={[styles.segBtn, view === v && { backgroundColor: colors.primary }]}>
              <Text style={{ color: view === v ? '#fff' : colors.textSecondary, fontWeight: '600', fontSize: FontSize.sm }}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {hasUpper && (
        <View style={[styles.segment, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {(['lower', 'upper'] as const).map((d) => (
            <TouchableOpacity key={d} onPress={() => setDeck(d)} style={[styles.segBtn, deck === d && { backgroundColor: colors.primary }]}>
              <Text style={{ color: deck === d ? '#fff' : colors.textSecondary, fontWeight: '600', fontSize: FontSize.sm }}>
                {d === 'lower' ? 'Lower bunks' : 'Upper bunks'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.legend}>
        {legend.map((l) => (
          <View key={l.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: l.bg, borderColor: l.border }]} />
            <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{l.label}</Text>
          </View>
        ))}
      </View>

      {shownView === 'plan' && (
        <PlanView scene={scene} deck={deck} selectedIds={selectedIds} styleFor={styleFor} onPick={toggle} colors={colors} typeFilter={typeFilter} />
      )}

      {shownView === 'grid' && <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ paddingVertical: Spacing.sm }}>
          <View style={[styles.door, { borderColor: colors.primary }]}>
            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '600' }}>Entrance</Text>
          </View>
          {rows.length === 0 && (
            <Text style={{ color: colors.textTertiary, marginVertical: Spacing.md }}>No {deck} bunks on this floor.</Text>
          )}
          {rows.map(({ row, list }) => (
            <View key={row} style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textTertiary }]}>{row}</Text>
              {list.map((s) => {
                const c = styleFor(s);
                const wide = s.podType !== 'single';
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => toggle(s)}
                    accessibilityRole="button"
                    accessibilityLabel={`Pod ${s.label}, ${podTypeName(s.podType)}, up to ${seatCapacity(s)} guests, ${s.status}`}
                    style={[styles.cell, { width: wide ? cell * 1.35 : cell, height: cell, backgroundColor: c.bg, borderColor: c.border }]}
                  >
                    <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>{s.label.replace(/-[UL]$/, '')}</Text>
                    {s.tag === 'women_only' && <Text style={{ color: c.text, fontSize: 9 }}>Women</Text>}
                    {wide && !s.tag && <Text style={{ color: c.text, fontSize: 9 }}>{s.podType}</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>}

      <Text style={{ color: colors.textTertiary, fontSize: 12, marginTop: 4 }}>
        {counts.available} free, {counts.booked + counts.held} taken for this time
      </Text>
      {!!note && <Text style={{ color: colors.warning, fontSize: 12, marginTop: 4 }}>{note}</Text>}
    </View>
  );
}

type ScenePod = { key: string; x: number; y: number; w: number; l: number; rot: number; name: string; seats: HallSeat[]; placed: boolean };
type SceneAmenity = { id: string; kind: string; name: string; x: number; y: number; w: number; l: number };
type Scene = { W: number; D: number; entry: string; pods: ScenePod[]; amenities: SceneAmenity[]; hasPlan: boolean };

const normRot = (r: unknown): 0 | 90 | 180 | 270 => {
  const n = ((Math.round(Number(r) / 90) * 90) % 360 + 360) % 360;
  return (n === 90 || n === 180 || n === 270 ? n : 0) as 0 | 90 | 180 | 270;
};
// vertical (0, 180): long side runs up and down, door on the short end. horizontal (90, 270): long side runs across, door on the long side.
const footprintOf = (podType: string, rot: number) => {
  const w = POD_W[podType] || POD_W.single;
  return rot === 90 || rot === 270 ? { w: POD_LEN, l: w } : { w, l: POD_LEN };
};
const podKeyOf = (s: HallSeat) => (s.col != null ? `${s.floor}|${s.row}|${s.col}` : `${s.floor}|${s.row}|id:${s.id}`);
const AMENITY_NAMES = ['reception', 'washroom', 'locker', 'stairs', 'lift', 'door', 'sofa', 'table', 'wall'];

function buildScene(all: HallSeat[], hall: any, floor: number): Scene {
  const seats = all.filter((s) => s.floor === floor);
  const objects: any[] = (hall?.objects || []).filter((o: any) => o && (o.kind === 'pod' || o.floor == null || o.floor === 0 || o.floor === floor));
  const saved = new Map<string, any>();
  for (const o of objects) if (o.kind === 'pod' && o.refId) saved.set(o.refId, o);
  const groups = new Map<string, HallSeat[]>();
  for (const s of seats) groups.set(podKeyOf(s), [...(groups.get(podKeyOf(s)) || []), s]);

  const pods: ScenePod[] = [];
  const loose: ScenePod[] = [];
  groups.forEach((list, key) => {
    const widest = list.reduce((a, s) => ((POD_W[s.podType] || 0) > (POD_W[a.podType] || 0) ? s : a), list[0]);
    // pods with no seat number are named from their set code (HD-13786), not a bare row letter
    const name = list[0].col != null ? `${list[0].row}${list[0].col}` : (list[0].label || list[0].row).replace(/^[A-Z]+-/, '').replace(/-[UL]$/, '');
    const sv = list.map((s) => saved.get(s.id)).find(Boolean);
    if (sv) {
      const rot = normRot(sv.rotation);
      const fp = footprintOf(widest.podType, rot);
      pods.push({ key, x: Number(sv.x) || 0, y: Number(sv.y) || 0, w: fp.w, l: fp.l, rot, name, seats: list, placed: true });
    } else {
      const fp = footprintOf(widest.podType, 0);
      loose.push({ key, x: 0, y: 0, w: fp.w, l: fp.l, rot: 0, name, seats: list, placed: false });
    }
  });
  if (loose.length) {
    const startY = pods.length ? Math.max(...pods.map((p) => p.y + p.l)) + AISLE_Y : MARGIN;
    const rowNames = [...new Set(loose.map((p) => p.seats[0].row))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    rowNames.forEach((r, ri) => {
      let cx = MARGIN;
      loose.filter((p) => p.seats[0].row === r).sort((a, b) => (a.seats[0].col ?? 0) - (b.seats[0].col ?? 0)).forEach((p) => {
        p.x = cx;
        p.y = startY + ri * (POD_LEN + AISLE_Y);
        cx += p.w + AISLE_X;
        pods.push(p);
      });
    });
  }
  const amenities: SceneAmenity[] = [];
  for (const o of objects) {
    if (o.kind === 'pod' || !AMENITY_NAMES.includes(o.kind)) continue;
    const turned = normRot(o.rotation) === 90 || normRot(o.rotation) === 270;
    const w = Number(o.wMm) || 1000;
    const l = Number(o.dMm) || 1000;
    amenities.push({ id: String(o.id), kind: o.kind, name: o.label || o.kind, x: Number(o.x) || 0, y: Number(o.y) || 0, w: turned ? l : w, l: turned ? w : l });
  }
  const needW = pods.length ? Math.max(...pods.map((p) => p.x + p.w)) + MARGIN : 0;
  const needD = pods.length ? Math.max(...pods.map((p) => p.y + p.l)) + MARGIN : 0;
  return {
    W: Math.max(hall?.widthMm || 0, needW, 3000),
    D: Math.max(hall?.depthMm || 0, needD, 3000),
    entry: hall?.entrySide || 'bottom',
    pods,
    amenities,
    hasPlan: pods.some((p) => p.placed),
  };
}

// The hall drawn to scale with the owner's real pod positions. Tap a pod to pick it. All native views.
function PlanView({ scene, deck, selectedIds, styleFor, onPick, colors, typeFilter }: {
  typeFilter: string;
  scene: Scene; deck: 'lower' | 'upper'; selectedIds: string[];
  styleFor: (s: HallSeat) => { bg: string; border: string; text: string };
  onPick: (s: HallSeat) => void; colors: any;
}) {
  const [avail, setAvail] = useState(W - 64);
  const minPod = Math.min(...scene.pods.map((p) => Math.min(p.w, p.l)), POD_W.single);
  const planW = Math.max(avail, Math.ceil((PLAN_MIN_POD_PX / minPod) * scene.W));
  const sc = planW / scene.W;
  const planH = scene.D * sc;
  const door = (rot: number) => (rot === 180 || rot === 270 ? 'top' : 'bottom');
  return (
    <View onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={planW > avail} nestedScrollEnabled>
        <View style={{ width: planW, height: planH, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 8, overflow: 'hidden' }}>
          <Text
            style={[styles.planEntrance, { backgroundColor: colors.primary },
              scene.entry === 'top' && { top: 0, left: planW / 2 - 28 },
              scene.entry === 'bottom' && { bottom: 0, left: planW / 2 - 28 },
              scene.entry === 'left' && { left: 0, top: planH / 2 - 8 },
              scene.entry === 'right' && { right: 0, top: planH / 2 - 8 }]}
          >Entrance</Text>
          {scene.amenities.map((a) => (
            <View key={a.id} style={[styles.planAmenity, { left: a.x * sc, top: a.y * sc, width: Math.max(14, a.w * sc), height: Math.max(10, a.l * sc), borderColor: colors.border, backgroundColor: colors.card }]}>
              <Text numberOfLines={1} style={{ fontSize: 8, color: colors.textTertiary }}>{a.name}</Text>
            </View>
          ))}
          {scene.pods.map((p) => {
            // the bunk on this footprint that matches the chosen level; a single-level pod just uses its only bunk
            const seat = p.seats.find((s) => s.deck === deck) || p.seats[0];
            const c = styleFor(seat);
            const wrongDeck = seat.deck !== deck;
            return (
              <TouchableOpacity
                key={p.key}
                activeOpacity={0.8}
                onPress={() => onPick(seat)}
                accessibilityRole="button"
                accessibilityLabel={`Pod ${seat.label}, ${podTypeName(seat.podType)}, up to ${seatCapacity(seat)} guests, ${selectedIds.includes(seat.id) ? 'selected' : seat.status}`}
                style={[styles.planPod, { left: p.x * sc, top: p.y * sc, width: p.w * sc, height: p.l * sc, backgroundColor: c.bg, borderColor: c.border, opacity: typeFilter !== 'all' && seat.podType !== typeFilter ? 0.25 : wrongDeck ? 0.55 : 1 }]}
              >
                <Text style={{ color: c.text, fontSize: Math.max(9, Math.min(13, p.w * sc * 0.3)), fontWeight: '700' }}>{p.name}</Text>
                {seatCapacity(seat) > 1 && p.w * sc > 30 && <Text style={{ color: c.text, fontSize: 9 }}>×{seatCapacity(seat)}</Text>}
                <View style={[styles.planDoor, door(p.rot) === 'top' ? { top: -1 } : { bottom: -1 }, { backgroundColor: c.border }]} />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
      <Text style={{ color: colors.textTertiary, fontSize: 11, marginTop: 4 }}>
        Plan drawn to scale. The bar on a pod is its door. Scroll sideways if the hall is wide.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  planEntrance: { position: 'absolute', color: '#fff', fontSize: 9, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden', zIndex: 2 },
  planAmenity: { position: 'absolute', borderWidth: 1, borderStyle: 'dashed', borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  planPod: { position: 'absolute', borderWidth: 1.5, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  planDoor: { position: 'absolute', left: 4, right: 4, height: 3, borderRadius: 2 },
  typeCard: { minHeight: 46, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, borderWidth: 1.5, justifyContent: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, padding: 3, marginBottom: Spacing.sm },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: Spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 12, height: 12, borderRadius: 3, borderWidth: 1.5 },
  door: { alignSelf: 'flex-start', marginLeft: 24, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderRadius: 6, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  rowLabel: { width: 18, fontWeight: '700', fontSize: 13 },
  cell: { borderWidth: 1.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
