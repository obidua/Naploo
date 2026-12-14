import { useState, useEffect, useMemo, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, Alert, RefreshControl } from 'react-native';
import { FontSize, FontWeight, Spacing, BorderRadius } from '@/theme';
import { useTheme } from '@/theme/useTheme';
import { Card } from '@/components/ui/Card';
import { Touch } from '@/components/ui/Touch';
import { partnerApi } from '@/services/api';
import { allPodsOf } from '@/store/partner';

const STATUS_COLOR: Record<string, string> = {
  available: '#16a34a',
  occupied: '#7c3aed',
  maintenance: '#d97706',
  inactive: '#dc2626',
};
const TYPES = ['all', 'single', 'double', 'king'] as const;
type TypeFilter = (typeof TYPES)[number];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "2000 x 900 mm" from the hall sizes the owner set for this pod type
const sizeText = (s?: { lengthMm: number; widthMm: number }) => (s ? `${s.lengthMm} x ${s.widthMm} mm` : '');

export default function PodsScreen() {
  const { colors: c } = useTheme();
  const [pods, setPods] = useState<any[]>([]);
  const [sizes, setSizes] = useState<Record<string, { lengthMm: number; widthMm: number }>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [filter, setFilter] = useState<TypeFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const h = await partnerApi.getMyHotel();
      const set = new Map<string, number>(h.podSets.map((s: any) => [s.id, s.hourlyRate] as [string, number]));
      // a pod without its own rate uses the rate of its pod set
      const all = allPodsOf(h).map((p) => ({ ...p, rate: Number(p.hourlyRate) > 0 ? Number(p.hourlyRate) : set.get(p.podSetId) ?? 0 }));
      all.sort((a, b) => String(a.podNumber).localeCompare(String(b.podNumber), undefined, { numeric: true }));
      setPods(all);
      setSizes(await partnerApi.getPodSizes().catch(() => ({})));
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => (filter === 'all' ? pods : pods.filter((p) => p.podType === filter)), [pods, filter]);
  const count = (st: string) => pods.filter((p) => p.status === st).length;
  const typeCount = (t: TypeFilter) => (t === 'all' ? pods.length : pods.filter((p) => p.podType === t).length);

  function toggleBlock(pod: any) {
    if (pod.status === 'occupied') { Alert.alert('Pod in use', 'A guest is checked in to this pod right now.'); return; }
    const block = pod.status !== 'maintenance';
    Alert.alert(
      block ? `Block ${pod.podNumber}?` : `Unblock ${pod.podNumber}?`,
      block ? 'Guests will not be able to book this pod until you unblock it.' : 'Guests will be able to book this pod again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: block ? 'Block pod' : 'Unblock pod',
          onPress: async () => {
            try { await partnerApi.setPodBlocked(pod.id, block); await load(); }
            catch (e: any) { Alert.alert('Could not update the pod', e?.message || 'Try again.'); }
          },
        },
      ],
    );
  }

  return (
    <FlatList
      data={visible}
      keyExtractor={(p) => p.id}
      contentContainerStyle={styles.list}
      style={{ backgroundColor: c.background }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      ListEmptyComponent={
        <Text style={{ color: c.textSecondary, textAlign: 'center', marginTop: Spacing.xl }}>
          {state === 'loading' ? 'Loading pods' : state === 'error' ? 'Could not load your pods. Pull down to try again.' : 'No pods here yet. Add pods from the hall editor on the partner portal.'}
        </Text>
      }
      ListHeaderComponent={
        <View>
          <View style={styles.summary}>
            {[['Available', count('available'), '#16a34a'], ['Occupied', count('occupied'), '#7c3aed'], ['Blocked', count('maintenance'), '#d97706']].map(([l, n, col]) => (
              <View key={String(l)} style={[styles.summaryItem, { backgroundColor: String(col) + '15' }]}>
                <Text style={[styles.summaryVal, { color: String(col) }]}>{n}</Text>
                <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>{l}</Text>
              </View>
            ))}
          </View>
          <View style={styles.chips}>
            {TYPES.filter((t) => t === 'all' || typeCount(t) > 0).map((t) => (
              <Touch key={t} onPress={() => setFilter(t)} style={[styles.chip, { backgroundColor: filter === t ? c.primary : c.surface, borderColor: filter === t ? c.primary : c.border }]}>
                <Text style={{ color: filter === t ? c.textInverse : c.textSecondary, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>
                  {cap(t)} ({typeCount(t)})
                </Text>
              </Touch>
            ))}
          </View>
          <Text style={{ color: c.textTertiary, fontSize: FontSize.xs, marginBottom: Spacing.md }}>
            Hall layout, pod positions, sizes and rates are edited in the hall editor on the partner portal. Tap a pod here to block or unblock it.
          </Text>
        </View>
      }
      renderItem={({ item: pod }) => {
        const col = STATUS_COLOR[pod.status] || c.textTertiary;
        const size = sizeText(sizes[pod.podType]);
        return (
          <Touch onPress={() => toggleBlock(pod)}>
            <Card style={styles.podCard}>
              <View style={[styles.dot, { backgroundColor: col }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.podNum, { color: c.text }]}>{pod.displayName || pod.podNumber}</Text>
                <Text style={[styles.podDetail, { color: c.textSecondary }]}>
                  {cap(String(pod.podType))}{pod.position ? ` · ${pod.position === 'upper' ? 'Upper' : 'Lower'} bunk` : ''}{size ? ` · ${size}` : ''}
                </Text>
                <Text style={[styles.podDetail, { color: c.textTertiary }]}>
                  Sleeps {pod.maxOccupancy}{pod.rate ? ` · ₹${pod.rate}/hr` : ''}
                </Text>
              </View>
              <Text style={[styles.podStatus, { color: col }]}>{pod.status === 'maintenance' ? 'Blocked' : cap(String(pod.status))}</Text>
            </Card>
          </Touch>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.lg },
  summary: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.lg },
  summaryItem: { flex: 1, alignItems: 'center', padding: Spacing.md, borderRadius: BorderRadius.md },
  summaryVal: { fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  summaryLabel: { fontSize: FontSize.xs, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  podCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  podNum: { fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  podDetail: { fontSize: FontSize.xs, marginTop: 1 },
  podStatus: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
});
