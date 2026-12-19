import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Touch } from '@/components/ui/Touch';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '@/theme/useTheme';
import { Typography, BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '@/theme';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils';
import { prefetchProperty, prefetchVisible } from '@/services/api';
import { IMAGE_CACHE_POLICY, IMAGE_PLACEHOLDER_BLURHASH, fastImageSource } from '@/utils/images';
import type { Pod } from '@/types';

interface PodCardProps {
  pod: Pod;
  compact?: boolean;
}

export function PodCard({ pod, compact = false }: PodCardProps) {
  const { colors } = useTheme();
  useEffect(() => { prefetchVisible(pod.propertyId); }, [pod.propertyId]);

  const handlePress = () => {
    router.push(`/property/${pod.propertyId}`);
  };

  if (compact)
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel={`Sleep pods at ${pod.propertyName}, ${pod.city}`}
        onPressIn={() => prefetchProperty(pod.propertyId)}
        onPress={handlePress}
        style={[styles.compactCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <Image
          source={fastImageSource(pod.image)}
          style={styles.compactPhoto}
          contentFit="cover"
          cachePolicy={IMAGE_CACHE_POLICY}
        />
        <View style={styles.compactBody}>
          <Text
            numberOfLines={2}
            style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.text }}
          >
            {pod.propertyName}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>{pod.city} · Sleep pods</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color={colors.starFilled} />
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              {pod.reviewsCount ? `${pod.rating.toFixed(1)} (${pod.reviewsCount})` : 'New stay'}
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: colors.textTertiary, marginTop: 'auto' }}>
            From{' '}
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.primary }}>
              {formatCurrency(pod.hourlyRate)}
            </Text>{' '}
            / hour
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </Touch>
    );
  return (
    <Touch
      onPressIn={() => prefetchProperty(pod.propertyId)}
        onPress={handlePress}
      activeOpacity={0.9}
      style={[styles.card, Shadow.md, { backgroundColor: colors.card }]}
    >
      <Image
        source={fastImageSource(pod.image)}
        style={styles.image}
        contentFit="cover"
        placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
        cachePolicy={IMAGE_CACHE_POLICY}
        transition={120}
      />
      <View style={styles.badges}>
        <Badge text="Sleep pods" variant="primary" />
      </View>

      <View style={styles.content}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {pod.propertyName}
        </Text>
        <View style={styles.locationRow}>
          <Ionicons name="business-outline" size={12} color={colors.textTertiary} />
          <Text style={[styles.subtext, { color: colors.textTertiary }]} numberOfLines={1}>
            {pod.city} · Hourly stays
          </Text>
        </View>

        <View style={styles.amenities}>
          {pod.amenities.slice(0, 4).map((a) => (
            <View key={a} style={[styles.amenityChip, { backgroundColor: colors.surface }]}>
              <Text style={[styles.amenityText, { color: colors.textSecondary }]}>{a}</Text>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color={colors.starFilled} />
            <Text style={[styles.ratingText, { color: colors.text }]}>{pod.rating}</Text>
            <Text style={[styles.reviewText, { color: colors.textTertiary }]}>
              ({pod.reviewsCount})
            </Text>
          </View>
          <Text style={[styles.price, { color: colors.primary }]}>
            {formatCurrency(pod.hourlyRate)}
            <Text style={[styles.priceUnit, { color: colors.textTertiary }]}>/hr</Text>
          </Text>
        </View>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 10,
    borderRadius: 14,
  },
  compactPhoto: { width: 90, height: 105, borderRadius: 10 },
  compactBody: { flex: 1, alignSelf: 'stretch', gap: 5, minWidth: 0 },
  card: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    width: 220,
  },
  image: {
    width: '100%',
    height: 150,
  },
  badges: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    gap: 4,
  },
  content: {
    padding: Spacing.md,
    gap: 4,
  },
  name: { fontFamily: Typography.heading, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subtext: {
    fontSize: FontSize.xs,
    flex: 1,
  },
  amenities: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  amenityChip: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
  },
  amenityText: {
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  reviewText: {
    fontSize: FontSize.xs,
  },
  price: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  priceUnit: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.regular,
  },
});
