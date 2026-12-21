import '../global.css';

import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { LaunchOverlay, useDaylightFonts } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { AppProviders } from '@/providers/AppProviders';
import { PasswordResetLinkIngress } from '@/features/auth/integration';

// Keep the native splash up until the fonts are ready; the launch overlay then takes over from
// the same first frame. Best effort: a failure here must never block the app.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

function ThemedRootNavigator() {
  const theme = useTheme(),
    fontsReady = useDaylightFonts(),
    [launching, setLaunching] = useState(true);
  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsReady]);
  return (
    <View style={{ flex: 1 }}>
      <PasswordResetLinkIngress />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(app)" />
        <Stack.Screen name="+not-found" />
      </Stack>
      {launching ? <LaunchOverlay ready={fontsReady} onDone={() => setLaunching(false)} /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <ThemedRootNavigator />
    </AppProviders>
  );
}
