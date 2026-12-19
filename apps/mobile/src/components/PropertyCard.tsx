import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Touch } from '@/components/ui/Touch';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '@/theme/useTheme';
import { Typography, BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '@/theme';
import { Rating } from '@/components/ui/Rating';
import { Badge } from '@/components/ui/Badge';
import { useFavoritesStore } from '@/store/app';
import { formatCurrency } from '@/utils';
import { prefetchProperty, prefetchVisible } from '@/services/api';
import { IMAGE_CACHE_POLICY, IMAGE_PLACEHOLDER_BLURHASH, fastImageSource } from '@/utils/images';
import type { Property } from '@/types';

const CARD_WIDTH = Dimensions.get('window').width - Spacing.lg * 2;

interface PropertyCardProps {
  property: Property;
  variant?: 'vertical' | 'horizontal' | 'compact';
}

// Naploo is pod first: a place with pods is a pod stay, whatever its business type.
const stayKind = (p: { podsCount?: number; roomsCount?: number; type?: string }) =>
  (p.podsCount || 0) > 0
    ? (p.roomsCount || 0) > 0
      ? 'Pods + rooms'
      : 'Sleep pods'
    : p.type === 'hotel'
      ? 'Hotel'
      : 'Homestay';

/** Small "camera 5" badge on a photo, so the guest sees at a glance how many photos a stay has. */
function PhotoCount({ count }: { count: number }) {
  if (!count || count < 2) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLabel={`${count} photos`}
      style={{ position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}
    >
      <Ionicons name="images-outline" size={12} color="#fff" />
      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{count}</Text>
    </View>
  );
}

export function PropertyCard({ property, variant = 'vertical' }: PropertyCardProps) {
  const { colors } = useTheme();
  useEffect(() => { prefetchVisible(property.id); }, [property.id]);
  const { toggle, isFavorite } = useFavoritesStore();
  const isFav = isFavorite(property.id);

  const handlePress = () => {
    router.push(`/property/${property.id}`);
  };

  if (variant === 'compact') {
    const hasPods = property.podsCount > 0;
    const price = hasPods ? property.podStartPrice : property.roomStartPrice;
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${property.name}, ${property.city}, from ${formatCurrency(price)} per ${hasPods ? 'hour' : 'night'}`}
        onPressIn={() => prefetchProperty(property.id)}
        onPress={handlePress}
        style={[styles.compactCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={styles.compactMain}>
          <View style={styles.compactPhoto}>
            <Image
              source={fastImageSource(property.images[0])}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
              cachePolicy={IMAGE_CACHE_POLICY}
            />
            <PhotoCount count={property.images.length} />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={isFav ? 'Remove saved stay' : 'Save stay'}
              accessibilityState={{ selected: isFav }}
              onPress={(event) => {
                event.stopPropagation();
                toggle(property.id);
              }}
              style={styles.compactHeart}
            >
              <Ionicons
                name={isFav ? 'heart' : 'heart-outline'}
                size={19}
                color={isFav ? colors.error : colors.primary}
              />
            </Touch>
          </View>
          <View style={styles.compactBody}>
            <Text style={[styles.compactName, { color: colors.text }]} numberOfLines={2}>
              {property.name}
            </Text>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={12} color={colors.textTertiary} />
              <Text
                style={[styles.compactMeta, { color: colors.textSecondary, flex: 1 }]}
                numberOfLines={1}
              >
                {property.city}
              </Text>
              {property.isVerified && (
                <Ionicons name="checkmark-circle-outline" size={13} color={colors.primary} />
              )}
            </View>
            <View style={styles.locationRow}>
              <Ionicons name="star" size={12} color={colors.starFilled} />
              <Text style={[styles.compactMeta, { color: colors.text }]}>
                {property.reviewsCount
                  ? `${property.rating.toFixed(1)} (${property.reviewsCount})`
                  : 'New stay'}
              </Text>
              <Text
                style={[styles.compactMeta, { color: colors.textTertiary, flexShrink: 1 }]}
                numberOfLines={1}
              >
                {' '}
                · {hasPods ? `${property.podsCount} pods` : `${property.roomsCount} rooms`}
              </Text>
            </View>
            <View style={styles.compactPriceRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.compactMeta, { color: colors.textTertiary }]}>
                  From{' '}
                  <Text style={[styles.compactPrice, { color: colors.primary }]}>
                    {formatCurrency(price)}
                  </Text>{' '}
                  / {hasPods ? 'hour' : 'night'}
                </Text>
              </View>
              <Ionicons name="arrow-forward" size={17} color={colors.primary} />
            </View>
          </View>
        </View>
        {(property.podTypeRates?.length || 0) > 1 && (
          <View style={[styles.compactRates, { borderTopColor: colors.divider }]}>
            {property.podTypeRates!.map((rate) => (
              <Text key={rate.type} style={[styles.compactMeta, { color: colors.textSecondary }]}>
                {rate.type === 'king' ? 'King' : rate.type === 'double' ? 'Double' : 'Single'}{' '}
                <Text style={{ fontWeight: '700', color: colors.text }}>
                  {formatCurrency(rate.from)}
                </Text>
              </Text>
            ))}
          </View>
        )}
      </Touch>
    );
  }

  if (variant === 'horizontal') {
    return (
      <Touch
        onPressIn={() => prefetchProperty(property.id)}
        onPress={handlePress}
        activeOpacity={0.9}
        style={[
          styles.hCard,
          Shadow.md,
          { backgroundColor: colors.card, borderColor: colors.borderLight },
        ]}
      >
        <Image
          source={fastImageSource(property.images[0])}
          style={styles.hImage}
          contentFit="cover"
          placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
          cachePolicy={IMAGE_CACHE_POLICY}
          transition={120}
        />
        <View style={styles.hContent}>
          <View style={styles.hHeader}>
            <Badge
              text={stayKind(property)}
              variant={property.type === 'hotel' ? 'primary' : 'secondary'}
            />
            {property.isVerified && (
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            )}
          </View>
          <Text style={[styles.hName, { color: colors.text }]} numberOfLines={1}>
            {property.name}
          </Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={12} color={colors.textTertiary} />
            <Text style={[styles.locationText, { color: colors.textTertiary }]} numberOfLines={1}>
              {property.city}
            </Text>
          </View>
          <Rating rating={property.rating} reviewsCount={property.reviewsCount} size="sm" />
          <View style={styles.hPricing}>
            <Text style={[styles.price, { color: colors.primary }]}>
              {formatCurrency(property.podStartPrice)}
              <Text style={[styles.priceUnit, { color: colors.textTertiary }]}>/hr</Text>
            </Text>
          </View>
        </View>
      </Touch>
    );
  }

  return (
    <Touch
      onPressIn={() => prefetchProperty(property.id)}
        onPress={handlePress}
      activeOpacity={0.9}
      style={[
        styles.card,
        Shadow.sm,
        { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
      ]}
    >
      <View style={styles.imageContainer}>
        <Image
          source={fastImageSource(property.images[0])}
          style={styles.image}
          contentFit="cover"
          placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
          cachePolicy={IMAGE_CACHE_POLICY}
          transition={120}
        />
        <PhotoCount count={property.images.length} />
        <View style={styles.imageOverlay}>
          <View
            style={{
              backgroundColor: 'rgba(255,255,255,0.92)',
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <Text style={{ color: '#064e3b', fontSize: 12, fontWeight: '700' }}>
              {stayKind(property)}
            </Text>
          </View>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={isFav ? 'Remove from saved places' : 'Save this stay'}
            accessibilityState={{ selected: isFav }}
            hitSlop={8}
            style={styles.heartButton}
            onPress={(event) => {
              event.stopPropagation();
              toggle(property.id);
            }}
          >
            <Ionicons
              name={isFav ? 'heart' : 'heart-outline'}
              size={22}
              color={isFav ? '#ef4444' : '#fff'}
            />
          </Touch>
        </View>
        {property.isVerified && (
          <View style={[styles.verifiedBadge, { backgroundColor: colors.success }]}>
            <Ionicons name="checkmark" size={10} color="#fff" />
            <Text style={styles.verifiedText}>Verified</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {property.name}
        </Text>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={14} color={colors.textTertiary} />
          <Text style={[styles.locationText, { color: colors.textTertiary }]} numberOfLines={1}>
            {property.address}, {property.city}
          </Text>
        </View>

        <Rating rating={property.rating} reviewsCount={property.reviewsCount} size="sm" />

        <View style={styles.stats}>
          <View style={styles.statItem}>
            <Ionicons name="bed-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.statText, { color: colors.textSecondary }]}>
              {property.podsCount} Pods
            </Text>
          </View>
          {property.roomsCount > 0 && (
            <>
              <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.statItem}>
                <Ionicons name="business-outline" size={14} color={colors.textSecondary} />
                <Text style={[styles.statText, { color: colors.textSecondary }]}>
                  {property.roomsCount} Rooms
                </Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.amenityRow}>
          {property.amenities.slice(0, 4).map((a) => (
            <View key={a} style={[styles.amenityChip, { backgroundColor: colors.surface }]}>
              <Text style={[styles.amenityText, { color: colors.textSecondary }]}>{a}</Text>
            </View>
          ))}
          {property.amenities.length > 4 && (
            <Text style={[styles.moreAmenities, { color: colors.textTertiary }]}>
              +{property.amenities.length - 4}
            </Text>
          )}
        </View>

        {(property.podTypeRates?.length || 0) > 1 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {property.podTypeRates!.map((r) => (
              <View
                key={r.type}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  {r.type === 'king' ? 'King' : r.type === 'double' ? 'Double' : 'Single'}{' '}
                  <Text style={{ fontWeight: '700', color: colors.text }}>
                    {formatCurrency(r.from)}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        )}
        <View style={styles.priceRow}>
          <View>
            <Text style={[styles.priceLabel, { color: colors.textTertiary }]}>Pods from</Text>
            <Text style={[styles.price, { color: colors.primary }]}>
              {formatCurrency(property.podStartPrice)}
              <Text style={[styles.priceUnit, { color: colors.textTertiary }]}>/hr</Text>
            </Text>
          </View>
          {property.roomsCount > 0 && property.roomStartPrice > 0 && (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.priceLabel, { color: colors.textTertiary }]}>Rooms from</Text>
              <Text style={[styles.price, { color: colors.text }]}>
                {formatCurrency(property.roomStartPrice)}
                <Text style={[styles.priceUnit, { color: colors.textTertiary }]}>/night</Text>
              </Text>
            </View>
          )}
        </View>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  compactCard: { borderWidth: 1, borderRadius: 14, padding: 10 },
  compactMain: { flexDirection: 'row', gap: 12 },
  compactPhoto: { width: 96, minHeight: 112, borderRadius: 10, overflow: 'hidden' },
  compactHeart: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderBottomLeftRadius: 12,
  },
  compactBody: { flex: 1, minWidth: 0, gap: 5, paddingVertical: 1 },
  compactName: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  compactMeta: { fontSize: 12, lineHeight: 17 },
  compactPrice: { fontSize: 16, fontWeight: '700' },
  compactPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 'auto',
    paddingTop: 3,
  },
  compactRates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 8,
    marginTop: 9,
    borderTopWidth: 1,
  },
  card: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    width: CARD_WIDTH,
  },
  imageContainer: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 200,
  },
  imageOverlay: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heartButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    gap: 3,
  },
  verifiedText: {
    color: '#fff',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  name: { fontFamily: Typography.heading, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: FontSize.sm,
    flex: 1,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statDivider: {
    width: 1,
    height: 14,
    backgroundColor: undefined,
  },
  statText: {
    fontSize: FontSize.sm,
  },
  amenityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    alignItems: 'center',
  },
  amenityChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  amenityText: {
    fontSize: FontSize.xs,
  },
  moreAmenities: {
    fontSize: FontSize.xs,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: Spacing.xs,
  },
  priceLabel: {
    fontSize: FontSize.xs,
  },
  price: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  priceUnit: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.regular,
  },
  // Horizontal variant
  hCard: {
    flexDirection: 'row',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hImage: {
    width: 120,
    height: 130,
  },
  hContent: {
    flex: 1,
    padding: Spacing.md,
    gap: 4,
  },
  hHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hName: { fontFamily: Typography.heading, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  hPricing: {
    marginTop: 'auto',
  },
});
