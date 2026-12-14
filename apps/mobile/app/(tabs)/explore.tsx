import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ScrollView, Dimensions } from 'react-native';
import { Touch } from '@/components/ui/Touch';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useTheme } from '@/theme/useTheme';
import { Typography, BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '@/theme';
import { PropertyCard } from '@/components/PropertyCard';
import { getCities, filterProperties, useDataStore, useFavoritesStore } from '@/store/app';
import type { Property } from '@/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type SortOption = 'rating' | 'price_low' | 'price_high' | 'reviews';
type ViewMode = 'list' | 'map';

export default function ExploreScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const route = useLocalSearchParams<{saved?:string}>();
  const [savedOnly,setSavedOnly] = useState(route.saved==='1');
  const favoriteIds = useFavoritesStore(s=>s.favoriteIds);
  useEffect(()=>{setSavedOnly(route.saved==='1');},[route.saved]);
  // leaving the tab ends the saved-only view, so tapping Explore later shows every stay
  useFocusEffect(useCallback(() => () => { setSavedOnly(false); router.setParams({ saved: undefined } as any); }, []));
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'all' | 'pods' | 'both'>('all'); // pod first: all stays, pods only, or pods with rooms
  const [sortBy, setSortBy] = useState<SortOption>('rating');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [showSortModal, setShowSortModal] = useState(false);

  // Subscribe to live store
  const storeProperties = useDataStore((s) => s.properties);
  const storeCities = useDataStore((s) => s.cities);
  const storeLoading = useDataStore((s) => s.loading);
  const loadAll = useDataStore((s) => s.loadAll);

  useFocusEffect(
    useCallback(() => {
      loadAll().catch(() => {});
    }, [loadAll])
  );

  const allCities = storeCities.length ? storeCities : getCities();

  const filteredProperties = useMemo(() => {
    const matches = filterProperties({
      city: selectedCity,
      type: 'all',
      sortBy: sortBy,
    }).filter((p) => selectedType === 'all' || (selectedType === 'pods' ? (p.roomsCount || 0) === 0 : (p.podsCount || 0) > 0 && (p.roomsCount || 0) > 0));
    return savedOnly ? matches.filter(p=>favoriteIds.has(p.id)) : matches;
  }, [selectedCity, selectedType, sortBy, storeProperties, savedOnly, favoriteIds]);

  const sortLabel: Record<SortOption, string> = {
    rating: 'Top Rated',
    price_low: 'Price: Low',
    price_high: 'Price: High',
    reviews: 'Most Reviews',
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{savedOnly ? 'Saved places' : 'Explore stays'}</Text>
        <View style={styles.headerRight}>
          <Touch accessibilityRole="button" accessibilityLabel={savedOnly?'Show all stays':'Show saved stays'} accessibilityState={{selected:savedOnly}} onPress={()=>setSavedOnly(!savedOnly)} style={{padding:10,borderRadius:10,backgroundColor:savedOnly?colors.surfaceTint:'transparent'}}><Ionicons name={savedOnly?'heart':'heart-outline'} size={22} color={colors.primary}/></Touch>
          {/* View Toggle */}
          <View style={[styles.viewToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Touch
              onPress={() => setViewMode('list')}
              style={[styles.viewToggleBtn, viewMode === 'list' && { backgroundColor: colors.primary }]}
            >
              <Ionicons name="list" size={16} color={viewMode === 'list' ? '#fff' : colors.textTertiary} />
            </Touch>
            <Touch
              onPress={() => setViewMode('map')}
              style={[styles.viewToggleBtn, viewMode === 'map' && { backgroundColor: colors.primary }]}
            >
              <Ionicons name="map" size={16} color={viewMode === 'map' ? '#fff' : colors.textTertiary} />
            </Touch>
          </View>
          <Touch onPress={() => router.push('/search')}>
            <Ionicons name="search" size={24} color={colors.text} />
          </Touch>
        </View>
      </View>

      {/* Search Bar */}
      <Touch
        onPress={() => router.push('/search')}
        style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Ionicons name="search" size={18} color={colors.textTertiary} />
        <Text numberOfLines={1} style={[styles.searchPlaceholder, { color: colors.textTertiary, flex: 1 }]}>
          Where are you going?
        </Text>
        <View style={[styles.searchDivider, { backgroundColor: colors.divider }]} />
        <Text style={[styles.searchPlaceholder, { color: colors.textTertiary }]}>Any dates</Text>
        <View style={[styles.filterIconBtn, { borderColor: colors.border }]}>
          <Ionicons name="options-outline" size={16} color={colors.text} />
        </View>
      </Touch>

      {/* City Filter - FIXED with proper contrast */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={{ paddingHorizontal: Spacing.lg, gap: Spacing.sm }}
      >
        <Touch
          onPress={() => setSelectedCity(null)}
          style={[
            styles.filterChip,
            {
              backgroundColor: !selectedCity ? colors.primary : colors.surface,
              borderColor: !selectedCity ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.filterChipText,
              { color: !selectedCity ? '#ffffff' : colors.text, fontWeight: !selectedCity ? FontWeight.semibold : FontWeight.medium },
            ]}
          >
            All Cities
          </Text>
        </Touch>
        {allCities.map((city) => {
          const isSelected = selectedCity === city.name;
          return (
            <Touch
              key={city.id}
              onPress={() => setSelectedCity(isSelected ? null : city.name)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.surface,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: isSelected ? '#ffffff' : colors.text, fontWeight: isSelected ? FontWeight.semibold : FontWeight.medium },
                ]}
              >
                {city.name}
              </Text>
            </Touch>
          );
        })}
      </ScrollView>

      {/* Type + Sort Row */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.typeRow}>
        <View style={styles.typeChips}>
          {(['all', 'pods', 'both'] as const).map((type) => {
            const isActive = selectedType === type;
            return (
              <Touch
                key={type}
                onPress={() => setSelectedType(type)}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: isActive ? colors.primary + '18' : 'transparent',
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.typeText,
                    { color: isActive ? colors.primary : colors.text },
                  ]}
                >
                  {type === 'all' ? 'All' : type === 'pods' ? 'Sleep pods' : 'Pods + rooms'}
                </Text>
              </Touch>
            );
          })}
        </View>
        <Touch
          onPress={() => {
            const opts: SortOption[] = ['rating', 'price_low', 'price_high', 'reviews'];
            const next = opts[(opts.indexOf(sortBy) + 1) % opts.length];
            setSortBy(next);
          }}
          style={[styles.sortBtn, { borderColor: colors.border }]}
        >
          <Ionicons name="swap-vertical-outline" size={16} color={colors.primary} />
          <Text style={[styles.sortText, { color: colors.text }]}>{sortLabel[sortBy]}</Text>
        </Touch>
      </ScrollView>

      {/* Results count */}
      <Text style={[styles.resultCount, { color: colors.textTertiary }]}>
        {filteredProperties.length} {filteredProperties.length === 1 ? 'property' : 'properties'} found
      </Text>

      {/* Map View */}
      {viewMode === 'map' ? (
        <View style={[styles.mapContainer, { backgroundColor: colors.surface }]}>
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map" size={48} color={colors.primary} />
            <Text style={[styles.mapText, { color: colors.text }]}>Map View</Text>
            <Text style={[styles.mapSubtext, { color: colors.textSecondary }]}>
              Showing {filteredProperties.length} properties
              {selectedCity ? ` in ${selectedCity}` : ' across all cities'}
            </Text>
            {/* Property pins list below map */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mapCards}>
              {filteredProperties.map((p) => (
                <Touch
                  key={p.id}
                  onPress={() => router.push(`/property/${p.id}`)}
                  style={[styles.mapCard, Shadow.md, { backgroundColor: colors.card }]}
                >
                  <Text style={[styles.mapCardName, { color: colors.text }]} numberOfLines={1}>{p.name}</Text>
                  <Text style={[styles.mapCardCity, { color: colors.textTertiary }]}>{p.city}</Text>
                  <View style={styles.mapCardRow}>
                    <Ionicons name="star" size={12} color={colors.starFilled} />
                    <Text style={[styles.mapCardRating, { color: colors.text }]}>{p.rating}</Text>
                    <Text style={[styles.mapCardPrice, { color: colors.primary }]}>₹{p.podStartPrice}/hr</Text>
                  </View>
                </Touch>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : (
        /* List View */
        <FlatList
          data={filteredProperties}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: Spacing.lg, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.lg }} />}
          renderItem={({ item }) => <PropertyCard property={item} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={48} color={colors.textTertiary} />
              <Text style={[styles.emptyText, { color: colors.text }]}>No properties found</Text>
              <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                Try changing your filters or selecting a different city
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
  },
  headerTitle: { fontFamily: Typography.heading, fontSize: FontSize['2xl'], fontWeight: FontWeight.bold },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },

  viewToggle: {
    flexDirection: 'row', borderRadius: BorderRadius.lg, borderWidth: 1, overflow: 'hidden',
  },
  viewToggleBtn: {
    paddingHorizontal: Spacing.sm, paddingVertical: 6,
  },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: Spacing.lg, marginBottom: Spacing.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, borderRadius: BorderRadius.full, borderWidth: 1, gap: Spacing.sm,
  },
  searchPlaceholder: { fontSize: FontSize.sm },
  searchDivider: { width: 1, height: 16 },
  filterIconBtn: {
    marginLeft: 'auto', width: 32, height: 32, borderRadius: 16, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },

  filterScroll: { flexGrow: 0, flexShrink: 0, marginBottom: Spacing.sm },
  filterChip: {
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: BorderRadius.full, borderWidth: 1,
  },
  filterChipText: {
    fontSize: FontSize.sm,
  },

  typeRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.lg, marginBottom: Spacing.sm,
  },
  typeChips: { flexDirection: 'row', gap: Spacing.sm },
  typeChip: {
    paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: BorderRadius.full, borderWidth: 1,
  },
  typeText: { fontSize: FontSize.sm, fontWeight: FontWeight.medium },

  sortBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: BorderRadius.full, borderWidth: 1,
  },
  sortText: { fontSize: FontSize.sm },

  resultCount: { fontSize: FontSize.sm, paddingHorizontal: Spacing.lg, marginBottom: Spacing.md },

  // Map View
  mapContainer: { flex: 1, margin: Spacing.lg, borderRadius: BorderRadius.xl, overflow: 'hidden' },
  mapPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, minHeight: 300 },
  mapText: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, marginTop: Spacing.md },
  mapSubtext: { fontSize: FontSize.sm, textAlign: 'center', marginTop: Spacing.xs },
  mapCards: { marginTop: Spacing.xl, maxHeight: 90 },
  mapCard: {
    width: 160, padding: Spacing.md, borderRadius: BorderRadius.lg, marginRight: Spacing.sm,
  },
  mapCardName: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  mapCardCity: { fontSize: FontSize.xs },
  mapCardRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  mapCardRating: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  mapCardPrice: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, marginLeft: 'auto' },

  // Empty
  empty: { alignItems: 'center', paddingVertical: Spacing['6xl'], gap: Spacing.sm },
  emptyText: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold },
  emptySubtext: { fontSize: FontSize.sm, textAlign: 'center' },
});
