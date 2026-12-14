import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Touch } from '@/components/ui/Touch';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/useTheme';
import { Typography } from '@/theme';

export function ScreenHeader({
  title,
  subtitle,
  brand = false,
  back = false,
  right,
}: {
  title?: string;
  subtitle?: string;
  brand?: boolean;
  back?: boolean;
  right?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        s.header,
        {
          paddingTop: insets.top + 4,
          backgroundColor: colors.background,
          borderBottomColor: colors.border,
        },
      ]}
    >
      {back && (
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={[s.back, { backgroundColor: colors.surface }]}
        >
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Touch>
      )}
      <View style={s.copy}>
        {brand ? (
          <>
            <Text style={[s.brand, { color: colors.primary }]}>
              NAPLOO<Text style={s.registered}>®</Text>
            </Text>
            <Text style={[s.tagline, { color: colors.textSecondary }]}>
              Sleep Pods & Pod Hotels
            </Text>
          </>
        ) : (
          <Text
            accessibilityRole="header"
            style={[s.title, { color: colors.text }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        )}
        {subtitle && (
          <Text style={[s.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {right && <View style={s.right}>{right}</View>}
    </View>
  );
}
const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  copy: { flex: 1, minWidth: 0 },
  brand: { fontSize: 23, fontWeight: '800', letterSpacing: 0.6 },
  registered: { fontSize: 11 },
  tagline: { fontSize: 10, marginTop: 1 },
  title: { fontFamily: Typography.heading, fontSize: 21, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 12, marginTop: 2 },
  back: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  right: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
