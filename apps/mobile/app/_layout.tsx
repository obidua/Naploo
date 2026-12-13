import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '@/store/auth';
import { useTheme } from '@/theme/useTheme';
import { setupNotifications } from '@/services/smartAlerts';
import { refreshSession } from '@/services/api';
import { AppState } from 'react-native';

export default function RootLayout() {
  const { colors, isDark } = useTheme();
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    hydrate().then(() => { if (useAuthStore.getState().isAuthenticated) refreshSession().catch(() => {}); });
    setupNotifications();
    // coming back to the app renews the sign-in, so a regularly used app stays signed in until the user signs out
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && useAuthStore.getState().isAuthenticated) refreshSession().catch(() => {});
    });
    return () => sub.remove();
  }, []);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="(auth)"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="property/[id]" />
        <Stack.Screen name="booking/[id]" />
        <Stack.Screen name="booking/confirm" />
        <Stack.Screen name="booking/success" />
      </Stack>
    </>
  );
}
