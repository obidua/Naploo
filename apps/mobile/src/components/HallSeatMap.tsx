import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { Spacing, FontSize } from '@/theme';
import { hallApi } from '@/services/api';
import { WebView } from 'react-native-webview';

// The 2D plan and the 3D hall are the web app's own pages, shown here so the app and the website always match.
const WEB_BASE = process.env.EXPO_PUBLIC_WEB_URL || 'https://naploo.com';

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
  const [view, setView] = useState<'plan' | '3d' | 'grid'>('plan');
  const [webLoading, setWebLoading] = useState(true);
  const selRef = useRef<string[]>(selectedIds);
  selRef.current = selectedIds;

  useEffect(() => {
    let live = true;
    setLoading(true);
    hallApi
      .layout(hotelId, checkInISO, checkOutISO)
      .then((r: any) => {
        if (!live) return;
        const list: HallSeat[] = r?.pods || [];
        setSeats(list);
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

  const toggle = (seat: HallSeat) => {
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

  // built once per view / floor / time window; later picks are sent back through messages, so the page does not reload
  const webUri = useMemo(() => {
    const q = new URLSearchParams({ hotelId, checkIn: checkInISO, checkOut: checkOutISO, view, floor: String(activeFloor), selected: selRef.current.join(','), max: String(maxSeats) });
    return `${WEB_BASE}/embed/hall?${q.toString()}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId, checkInISO, checkOutISO, view, activeFloor, maxSeats]);

  const onWebMessage = (e: { nativeEvent: { data: string } }) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg?.type === 'select' && Array.isArray(msg.ids)) {
        const ids = new Set<string>(msg.ids);
        onChange((seats || []).filter((s) => ids.has(s.id)));
      }
    } catch { /* ignore */ }
  };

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

      <View style={[styles.segment, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        {([['plan', '2D plan'], ['3d', '3D hall'], ['grid', 'List']] as const).map(([v, label]) => (
          <TouchableOpacity key={v} onPress={() => { setView(v); setWebLoading(true); }} style={[styles.segBtn, view === v && { backgroundColor: colors.primary }]}>
            <Text style={{ color: view === v ? '#fff' : colors.textSecondary, fontWeight: '600', fontSize: FontSize.sm }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {view !== 'grid' && (
        <View style={{ height: 480, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, marginBottom: 6 }}>
          <WebView
            key={webUri}
            source={{ uri: webUri }}
            onMessage={onWebMessage}
            onLoadEnd={() => setWebLoading(false)}
            javaScriptEnabled
            domStorageEnabled
            originWhitelist={[WEB_BASE]}
            nestedScrollEnabled
            startInLoadingState={false}
            style={{ backgroundColor: '#fff' }}
          />
          {webLoading && <ActivityIndicator color={colors.primary} style={StyleSheet.absoluteFill} />}
        </View>
      )}

      {view === 'grid' && hasUpper && (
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

      {view === 'grid' && <View style={styles.legend}>
        {legend.map((l) => (
          <View key={l.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: l.bg, borderColor: l.border }]} />
            <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{l.label}</Text>
          </View>
        ))}
      </View>}

      {view === 'grid' && <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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
                    accessibilityLabel={`Pod ${s.label}, ${s.status}`}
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

const styles = StyleSheet.create({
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
