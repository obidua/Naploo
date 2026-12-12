import { PLACE_CATEGORIES } from '@/data/placeCategories';
import React, { useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  FlatList,
  RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/useTheme';
import { Typography, BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '@/theme';
import { ScreenHeader } from '@/components/portal/ScreenHeader';
import { SearchBar } from '@/components/SearchBar';
import { PropertyCard } from '@/components/PropertyCard';
import { PodCard } from '@/components/PodCard';
import { NearbyPodsBar } from '@/components/NearbyPodsBar';
import { getPopularCities } from '@/data/properties';
import { getHeroStats, getProperties, getPods, getDeals, useFavoritesStore, useDataStore } from '@/store/app';
import { formatCurrency } from '@/utils';
import { ensureUserLocation, useSmartAlertsStore } from '@/services/smartAlerts';
import { IMAGE_CACHE_POLICY, IMAGE_PLACEHOLDER_BLURHASH, fastImageSource, prefetchImages } from '@/utils/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  // Subscribe to the live data store — re-renders after loadAll() resolves
  const storeProperties = useDataStore((s) => s.properties);
  const storePods = useDataStore((s) => s.pods);
  const storeCities = useDataStore((s) => s.cities);
  const loadAll = useDataStore((s) => s.loadAll);
  const locationLabel = useSmartAlertsStore((s) => s.locationLabel);
  const locationPermission = useSmartAlertsStore((s) => s.locationPermission);

  useFocusEffect(
    useCallback(() => {
      loadAll().catch(() => {});
    }, [loadAll])
  );

  useEffect(() => {
    ensureUserLocation({ prompt: false }).catch(() => {});
  }, []);

  // storeProperties is used as a dependency so heroStats refresh after fetch
  const popularCities = storeCities.length ? storeCities.slice(0, 8) : getPopularCities();
  const heroStats = useMemo(() => getHeroStats(), [storeProperties, storePods, storeCities]);
  const properties = storeProperties.length ? storeProperties : getProperties();
  const pods = storePods.length ? storePods : getPods();
  const deals = getDeals();

  useEffect(() => {
    prefetchImages([
      ...deals.slice(0, 4).map((deal) => deal.image),
      ...popularCities.slice(0, 6).map((city) => city.image),
      ...pods.slice(0, 6).map((pod) => pod.image),
      ...properties.slice(0, 4).map((property) => property.images[0]),
    ], 20);
  }, [deals, popularCities, pods, properties]);

  const handleLocationPress = () => {
    ensureUserLocation({ prompt: true }).catch(() => {});
  };

  const loading = useDataStore(s => s.loading);
  const loadError = useDataStore(s => s.error);
  return (
    <View style={[styles.container,{backgroundColor:colors.background}]}>
    <ScreenHeader brand right={<TouchableOpacity accessibilityRole="button" accessibilityLabel="My bookings" onPress={()=>router.push('/(tabs)/bookings')} style={{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:colors.surfaceTint}}><Ionicons name="calendar-outline" size={21} color={colors.primary}/></TouchableOpacity>}/>
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={()=>loadAll(true).catch(()=>{})} tintColor={colors.primary}/>}
      contentContainerStyle={{ paddingBottom: 28 }}
    >
      <View style={styles.portalHero}>
        <Image source={require('../../assets/portal-lobby.webp')} style={StyleSheet.absoluteFill} contentFit="cover"/>
        <LinearGradient colors={isDark ? ['#0c2018f5','#0c2018c0','#0c201840'] : ['#faf8f5f5','#faf8f5d0','#faf8f540']} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
        <Text style={[styles.heroEyebrow,{color:colors.primary}]}>A LITTLE PAUSE. A BETTER JOURNEY.</Text>
        <Text accessibilityRole="header" style={[styles.portalHeadline,{color:colors.text}]}>Find your space{'\n'}to rest.</Text>
        <View style={[styles.heroRule,{backgroundColor:colors.primary}]}/>
        <Text style={[styles.portalSubtitle,{color:colors.textSecondary}]}>Private pods. Flexible hours.{'\n'}A better pause for every journey.</Text>
        <TouchableOpacity onPress={handleLocationPress} accessibilityRole="button" accessibilityLabel="Choose your current location" style={[styles.portalLocation,{backgroundColor:colors.card,borderColor:colors.border}]}><Ionicons name="location-outline" size={15} color={colors.primary}/><Text style={{fontSize:12,color:colors.textSecondary,flexShrink:1}} numberOfLines={1}>{locationLabel || 'Find pods near you'}</Text><Ionicons name="chevron-forward" size={13} color={colors.primary}/></TouchableOpacity>
      </View>
      {/* ── Search Bar (overlapping hero) ── */}
      <View style={styles.searchWrapper}>
        <SearchBar />
      </View>

      {loadError && <View style={{marginHorizontal:20,marginBottom:16,padding:13,borderWidth:1,borderColor:colors.border,borderRadius:12,backgroundColor:colors.card}}><Text style={{fontSize:13,color:colors.textSecondary}}>Live stays could not refresh. Pull down to try again.</Text></View>}
      {/* ── Nearby Pods — Location Aware ── */}
      <View style={[styles.section, { paddingHorizontal: Spacing.lg }]}>
        <NearbyPodsBar />
      </View>

      {/* ── Where do you want to rest? Place categories ── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Find a pod near</Text>
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={PLACE_CATEGORIES}
          keyExtractor={(item) => item.key}
          contentContainerStyle={{ paddingHorizontal: Spacing.lg, gap: Spacing.md }}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => router.push(`/search?category=${item.key}` as any)}
              accessibilityRole="button"
              accessibilityLabel={`Pods near ${item.label}`}
              style={styles.quickAction}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: colors.primary + '14' }]}>
                <Ionicons name={item.icon} size={28} color={colors.primary} />
              </View>
              <Text style={[styles.quickActionLabel, { color: colors.text }]} numberOfLines={2}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* ── Deals & Offers ── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Deals & Offers</Text>
          <TouchableOpacity onPress={() => router.push('/search')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={deals}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: Spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push('/search')}
              style={[styles.dealCard, { backgroundColor: item.color }]}
            >
              <View style={styles.dealContent}>
                <Text style={styles.dealTitle}>{item.title}</Text>
                <Text style={styles.dealSubtitle}>{item.subtitle}</Text>
                <View style={styles.dealCode}>
                  <Text style={styles.dealCodeText}>Use: {item.code}</Text>
                </View>
              </View>
              <Image
                source={fastImageSource(item.image)}
                style={styles.dealImage}
                contentFit="cover"
                placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
                cachePolicy={IMAGE_CACHE_POLICY}
                transition={120}
              />
            </TouchableOpacity>
          )}
        />
      </View>

      {/* ── Popular Cities ── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Popular Cities</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/explore')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>View All</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={popularCities}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: Spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => router.push(`/search?city=${item.name}` as any)}
              activeOpacity={0.9}
              style={styles.cityCard}
            >
              <Image
                source={fastImageSource(item.image)}
                style={styles.cityImage}
                contentFit="cover"
                placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
                cachePolicy={IMAGE_CACHE_POLICY}
                transition={120}
              />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.7)']}
                style={styles.cityGradient}
              >
                <Text style={styles.cityName}>{item.name}</Text>
                <Text style={styles.cityCount}>{item.propertyCount} properties</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* ── Featured Pods ── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Featured Pods</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/explore')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={pods.filter((p) => p.status === 'available').slice(0, 6)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: Spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
          renderItem={({ item }) => <PodCard pod={item} />}
        />
      </View>

      {/* ── Top Rated Properties ── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Top Rated</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/explore')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.propertyList}>
          {properties
            .sort((a, b) => b.rating - a.rating)
            .slice(0, 4)
            .map((property) => (
              <View key={property.id} style={{ paddingHorizontal: Spacing.lg, marginBottom: Spacing.lg }}>
                <PropertyCard property={property} />
              </View>
            ))}
        </View>
      </View>

      {/* ── Naploo Everywhere ── */}
      <View style={[styles.section, { paddingHorizontal: Spacing.lg }]}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: Spacing.sm }]}>
          Naploo — Everywhere You Go
        </Text>
        <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: Spacing.md, lineHeight: 20 }}>
          Find pods at airports, railways, highways, hospitals, tourist places, bus stands, IT parks & malls across India.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
          {[
            { icon: 'airplane' as const, label: 'Airports', count: '25+' },
            { icon: 'train' as const, label: 'Railways', count: '40+' },
            { icon: 'car-sport' as const, label: 'Highways', count: '100+' },
            { icon: 'medkit' as const, label: 'Hospitals', count: '30+' },
            { icon: 'bus' as const, label: 'Bus Stands', count: '35+' },
            { icon: 'camera' as const, label: 'Tourist', count: '50+' },
            { icon: 'business' as const, label: 'IT Parks', count: '45+' },
            { icon: 'storefront' as const, label: 'Malls', count: '20+' },
          ].map((loc) => (
            <TouchableOpacity
              key={loc.label}
              onPress={() => router.push('/search' as any)}
              style={[{
                flexDirection: 'row', alignItems: 'center', gap: 7,
                backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10,
                borderRadius: 20, borderWidth: 1, borderColor: colors.borderLight,
              }]}
            >
              <Ionicons name={loc.icon} size={18} color={colors.primary} />
              <Text style={{ fontSize: FontSize.sm, fontWeight: '600', color: colors.text }}>{loc.label}</Text>
              <Text style={{ fontSize: FontSize.xs, color: colors.primary }}>{loc.count}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* ── Travel Smart ── */}
      <View style={[styles.section, { paddingHorizontal: Spacing.lg }]}>
        <View style={[{
          backgroundColor: isDark ? '#0b3b38' : '#f0fdfa',
          borderRadius: 20, padding: Spacing.lg, gap: Spacing.md,
          borderWidth: 1, borderColor: isDark ? '#115e59' : '#99f6e4',
        }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary + '1a' }}>
              <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
            </View>
            <View>
              <Text style={{ fontSize: FontSize.lg, fontWeight: '700', color: colors.text }}>Travel Smart with Naploo</Text>
              <Text style={{ fontSize: FontSize.sm, color: colors.textSecondary }}>Your safety companion on the road</Text>
            </View>
          </View>
          {[
            { icon: 'location' as const, text: 'Auto-detects when you need rest based on travel time & speed' },
            { icon: 'notifications' as const, text: 'Smart notifications suggest nearby pods when you drive long hours' },
            { icon: 'moon' as const, text: 'Late-night driving alerts with nearest rest stop locations' },
            { icon: 'flash' as const, text: 'A short nap at a pod is a safer break than driving tired' },
          ].map((item, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' }}>
              <Ionicons name={item.icon} size={18} color={colors.primary} style={{ marginTop: 1 }} />
              <Text style={{ fontSize: FontSize.sm, color: colors.textSecondary, flex: 1, lineHeight: 20 }}>{item.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* ── Why Naploo ── */}
      <View style={[styles.section, { paddingHorizontal: Spacing.lg }]}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: Spacing.lg }]}>
          Why Book with Naploo?
        </Text>
        {[
          { icon: 'flash-outline' as const, title: 'Instant Booking', desc: 'Book pods in seconds, check-in within minutes' },
          { icon: 'shield-checkmark-outline' as const, title: 'Verified partners', desc: 'Every pod hotel is approved by Naploo before it goes live' },
          { icon: 'wallet-outline' as const, title: 'Clear pricing', desc: 'See the full price with GST before you pay' },
          { icon: 'time-outline' as const, title: 'Flexible Hourly Stays', desc: 'Book for 1-12 hours, perfect for transit' },
        ].map((item) => (
          <View key={item.title} style={[styles.featureRow, { borderBottomColor: colors.divider }]}>
            <View style={[styles.featureIcon, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons name={item.icon} size={22} color={colors.primary} />
            </View>
            <View style={styles.featureContent}>
              <Text style={[styles.featureTitle, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>{item.desc}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  portalHero:{paddingHorizontal:22,paddingTop:24,paddingBottom:58,overflow:'hidden'},
  heroEyebrow:{fontSize:9,fontWeight:'700',letterSpacing:1.2,marginBottom:11},
  portalHeadline:{fontFamily:Typography.heading,fontSize:36,lineHeight:40,fontWeight:'700',letterSpacing:-1},
  heroRule:{width:43,height:3,marginTop:12,marginBottom:11,borderRadius:3},
  portalSubtitle:{fontSize:13,lineHeight:19},
  portalLocation:{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',marginTop:15,paddingHorizontal:10,paddingVertical:9,borderRadius:9,borderWidth:1,maxWidth:'75%'},
  // Hero
  hero: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 80,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroLogo: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.extrabold,
    color: '#ffffff',
    letterSpacing: 1,
  },
  heroTagline: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  locationChip: {
    marginTop: Spacing.sm,
    alignSelf: 'flex-start',
    maxWidth: SCREEN_WIDTH * 0.58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  locationText: {
    flexShrink: 1,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    color: '#fff',
  },
  notifBtn: {
    position: 'relative',
    padding: Spacing.sm,
  },
  notifDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    borderWidth: 1.5,
    borderColor: '#0d9488',
  },
  heroStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: Spacing['2xl'],
  },
  heroStat: {
    alignItems: 'center',
  },
  heroStatNum: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.extrabold,
    color: '#fcd34d', // gold accent (number 1 / Surya)
    letterSpacing: 0.5,
  },
  heroStatLabel: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
  },
  // Search
  searchWrapper: {
    marginTop: -30,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.xl,
    ...Shadow.lg,
  },
  // Sections
  section: {
    marginBottom: Spacing['2xl'],
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  sectionTitle: { fontFamily: Typography.heading,
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
  },
  seeAll: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  // Quick Actions
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.lg,
  },
  quickAction: {
    alignItems: 'center',
    gap: Spacing.sm,
    width: 80,
  },
  quickActionIcon: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
    textAlign: 'center',
  },
  // Deals
  dealCard: {
    width: SCREEN_WIDTH * 0.75,
    borderRadius: BorderRadius.xl,
    flexDirection: 'row',
    overflow: 'hidden',
    height: 130,
  },
  dealContent: {
    flex: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  dealTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  dealSubtitle: {
    fontSize: FontSize.xs,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 4,
  },
  dealCode: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.sm,
  },
  dealCodeText: {
    color: '#fff',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  dealImage: {
    width: 110,
    height: '100%',
    opacity: 0.85,
    borderTopRightRadius: BorderRadius.xl,
    borderBottomRightRadius: BorderRadius.xl,
  },
  // Cities
  cityCard: {
    width: 150,
    height: 200,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  cityImage: {
    width: '100%',
    height: '100%',
  },
  cityGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.md,
    paddingTop: Spacing['3xl'],
  },
  cityName: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  cityCount: {
    fontSize: FontSize.xs,
    color: 'rgba(255,255,255,0.8)',
  },
  // Properties
  propertyList: {},
  // Features
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
  featureDesc: {
    fontSize: FontSize.sm,
    marginTop: 2,
  },
});
