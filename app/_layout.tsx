import { useEffect, useState } from 'react';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { GlassFieldProvider, LaunchOverlay, useDaylightFonts } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { AppProviders } from '@/providers/AppProviders';
import { PasswordResetLinkIngress } from '@/features/auth/integration';
import { SessionRemindersGuard } from '@/features/reminders/SessionRemindersGuard';
import { AccountDeletedOverlay } from '@/features/profile/components/AccountDeletedOverlay';
import { ArrivalOverlay } from '@/features/auth/components/ArrivalOverlay';
import { WorkoutCopyGuard } from '@/features/workout/WorkoutCopyGuard';

// Keep the native splash up until the fonts are ready; the launch overlay then takes over from
// the same first frame. Best effort: a failure here must never block the app.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

// The navigator paints its own background (light grey by default). Make it clear so the shared
// colour field drawn behind it shows through every screen.
const clearNavigationTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: 'transparent', card: 'transparent' },
};

function ThemedRootNavigator() {
  const theme = useTheme(),
    fontsReady = useDaylightFonts(),
    [launching, setLaunching] = useState(true);
  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsReady]);
  return (
    <GlassFieldProvider>
      <PasswordResetLinkIngress />
      <SessionRemindersGuard />
      <WorkoutCopyGuard />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <ThemeProvider value={clearNavigationTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(onboarding)" />
          <Stack.Screen name="(app)" />
          <Stack.Screen name="+not-found" />
        </Stack>
      </ThemeProvider>
      <ArrivalOverlay />
      <AccountDeletedOverlay />
      {launching ? <LaunchOverlay ready={fontsReady} onDone={() => setLaunching(false)} /> : null}
    </GlassFieldProvider>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <ThemedRootNavigator />
    </AppProviders>
  );
}
