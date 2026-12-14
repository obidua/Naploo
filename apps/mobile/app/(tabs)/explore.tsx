import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  Modal,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useTheme } from '@/theme/useTheme';
import { Touch } from '@/components/ui/Touch';
import { ScreenHeader } from '@/components/portal/ScreenHeader';
import { PropertyCard } from '@/components/PropertyCard';
import { getCities, filterProperties, useDataStore, useFavoritesStore } from '@/store/app';

type SortOption = 'rating' | 'price_low' | 'price_high' | 'reviews';
const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'rating', label: 'Top rated' },
  { key: 'price_low', label: 'Price: low to high' },
  { key: 'price_high', label: 'Price: high to low' },
  { key: 'reviews', label: 'Most reviewed' },
];

export default function ExploreScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const route = useLocalSearchParams<{ saved?: string }>();
  const [savedOnly, setSavedOnly] = useState(route.saved === '1');
  const favoriteIds = useFavoritesStore((s) => s.favoriteIds);
  useEffect(() => {
    setSavedOnly(route.saved === '1');
  }, [route.saved]);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'all' | 'pods' | 'both'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('rating');
  const [showSort, setShowSort] = useState(false);
  const properties = useDataStore((s) => s.properties);
  const storeCities = useDataStore((s) => s.cities);
  const loading = useDataStore((s) => s.loading);
  const error = useDataStore((s) => s.error);
  const loadAll = useDataStore((s) => s.loadAll);
  useFocusEffect(
    useCallback(() => {
      loadAll().catch(() => {});
    }, [loadAll]),
  );
  const cities = storeCities.length ? storeCities : getCities();
  const results = useMemo(() => {
    const matches = filterProperties({ city: selectedCity, type: selectedType, sortBy });
    return savedOnly ? matches.filter((p) => favoriteIds.has(p.id)) : matches;
  }, [selectedCity, selectedType, sortBy, properties, savedOnly, favoriteIds]);
  const chip = (selected: boolean) => ({
    backgroundColor: selected ? colors.primary : colors.card,
    borderColor: selected ? colors.primary : colors.border,
  });
  return (
    <View style={[s.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={savedOnly ? 'Saved stays' : 'Explore stays'}
        right={
          <View style={s.row}>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={savedOnly ? 'Show all stays' : 'Show saved stays'}
              accessibilityState={{ selected: savedOnly }}
              onPress={() => setSavedOnly(!savedOnly)}
              style={s.icon}
            >
              <Ionicons
                name={savedOnly ? 'heart' : 'heart-outline'}
                size={22}
                color={colors.primary}
              />
            </Touch>
            <Touch
              accessibilityRole="button"
              accessibilityLabel="Search stays"
              onPress={() => router.push('/search')}
              style={s.icon}
            >
              <Ionicons name="search-outline" size={22} color={colors.primary} />
            </Touch>
          </View>
        }
      />
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Search city, airport or pod hotel"
        onPress={() => router.push('/search')}
        style={[s.search, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <Ionicons name="search-outline" size={18} color={colors.textTertiary} />
        <Text style={{ fontSize: 14, color: colors.textSecondary, flex: 1 }}>
          City, airport or pod hotel
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </Touch>
      {cities.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.chipScroll}
          contentContainerStyle={s.chipContent}
        >
          <Touch
            accessibilityRole="button"
            accessibilityState={{ selected: !selectedCity }}
            onPress={() => setSelectedCity(null)}
            style={[s.chip, chip(!selectedCity)]}
          >
            <Text
              style={[s.chipText, { color: !selectedCity ? colors.primaryContrast : colors.text }]}
            >
              All cities
            </Text>
          </Touch>
          {cities.map((city) => (
            <Touch
              key={city.id}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedCity === city.name }}
              onPress={() => setSelectedCity(selectedCity === city.name ? null : city.name)}
              style={[s.chip, chip(selectedCity === city.name)]}
            >
              <Text
                style={[
                  s.chipText,
                  { color: selectedCity === city.name ? colors.primaryContrast : colors.text },
                ]}
              >
                {city.name}
              </Text>
            </Touch>
          ))}
        </ScrollView>
      )}
      <View style={[s.row, { paddingHorizontal: 16, gap: 8 }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: 6 }}
        >
          {(['all', 'pods', 'both'] as const).map((type) => (
            <Touch
              key={type}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedType === type }}
              onPress={() => setSelectedType(type)}
              style={[
                s.typeChip,
                {
                  borderColor: selectedType === type ? colors.primary : colors.border,
                  backgroundColor: selectedType === type ? colors.surfaceTint : colors.card,
                },
              ]}
            >
              <Text
                style={[
                  s.chipText,
                  { color: selectedType === type ? colors.primary : colors.text },
                ]}
              >
                {type === 'all' ? 'All' : type === 'pods' ? 'Pods' : 'Pods + rooms'}
              </Text>
            </Touch>
          ))}
        </ScrollView>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={`Sort stays, ${SORT_OPTIONS.find((o) => o.key === sortBy)?.label}`}
          onPress={() => setShowSort(true)}
          style={[
            s.typeChip,
            s.row,
            { gap: 4, borderColor: colors.border, backgroundColor: colors.card },
          ]}
        >
          <Ionicons name="swap-vertical-outline" size={15} color={colors.primary} />
          <Text style={[s.chipText, { color: colors.text }]}>Sort</Text>
          <Ionicons name="chevron-down" size={12} color={colors.primary} />
        </Touch>
      </View>
      <Text accessibilityLiveRegion="polite" style={[s.count, { color: colors.textTertiary }]}>
        {loading && !properties.length
          ? 'Finding stays…'
          : `${results.length} ${savedOnly ? 'saved ' : ''}${results.length === 1 ? 'stay' : 'stays'} · ${SORT_OPTIONS.find((o) => o.key === sortBy)?.label}`}
      </Text>
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.list}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => loadAll(true).catch(() => {})}
            tintColor={colors.primary}
          />
        }
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => <PropertyCard property={item} variant="compact" />}
        ListEmptyComponent={
          <View style={s.empty}>
            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Ionicons
                name={
                  error && !properties.length
                    ? 'cloud-offline-outline'
                    : savedOnly
                      ? 'heart-outline'
                      : 'search-outline'
                }
                size={36}
                color={colors.textTertiary}
              />
            )}
            <Text style={[s.emptyTitle, { color: colors.text }]}>
              {loading
                ? 'Finding stays'
                : error && !properties.length
                  ? 'Could not load stays'
                  : savedOnly
                    ? 'Your saved stays appear here'
                    : 'No matching stays'}
            </Text>
            <Text style={[s.emptyCopy, { color: colors.textSecondary }]}>
              {error && !properties.length
                ? 'Pull down to retry.'
                : savedOnly
                  ? 'Tap the heart on a stay to save it for later.'
                  : 'Try another city or change your filters.'}
            </Text>
            {(selectedCity || selectedType !== 'all') && (
              <Touch
                onPress={() => {
                  setSelectedCity(null);
                  setSelectedType('all');
                }}
                style={s.reset}
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Reset filters</Text>
              </Touch>
            )}
          </View>
        }
      />
      <Modal
        visible={showSort}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSort(false)}
      >
        <View style={s.overlay}>
          <Pressable
            accessibilityLabel="Close sort options"
            onPress={() => setShowSort(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            accessibilityViewIsModal
            style={[s.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}
          >
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={[s.emptyTitle, { color: colors.text }]}>Sort stays</Text>
              <Touch
                accessibilityRole="button"
                accessibilityLabel="Close sort options"
                onPress={() => setShowSort(false)}
                style={s.icon}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </Touch>
            </View>
            {SORT_OPTIONS.map((option) => (
              <Touch
                key={option.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: sortBy === option.key }}
                onPress={() => {
                  setSortBy(option.key);
                  setShowSort(false);
                }}
                style={[s.option, { borderBottomColor: colors.divider }]}
              >
                <Text style={{ fontSize: 15, color: colors.text, flex: 1 }}>{option.label}</Text>
                <Ionicons
                  name={sortBy === option.key ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={colors.primary}
                />
              </Touch>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 44,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  // fixed height with the chips centred in it, so the next row can never sit on top of them
  chipScroll: { flexGrow: 0, flexShrink: 0, height: 56, marginBottom: 6 },
  chipContent: { paddingHorizontal: 16, gap: 6, alignItems: 'center' },
  chip: {
    height: 44,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: 'center',
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  typeChip: {
    minHeight: 44,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: 'center',
  },
  count: { fontSize: 12, paddingHorizontal: 16, paddingVertical: 9 },
  list: { paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyCopy: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  reset: { minHeight: 44, justifyContent: 'center' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: 1,
    gap: 12,
  },
});
