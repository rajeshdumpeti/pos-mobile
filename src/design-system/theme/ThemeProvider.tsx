import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ColorSchemeName, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { getDaylightTokens, type DaylightTokens } from '@/design-system/daylight/tokens';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  defaultThemePreference,
  parseThemePreference,
  ResolvedAppearance,
  ThemePreference,
} from './appearancePreference';
import {
  appearancePreferenceStorage,
  AppearancePreferenceStorage,
} from './appearancePreferenceStorage';

export type POSTheme = {
  mode: ResolvedAppearance;
  isDark: boolean;
  /** The Daylight Pro tokens for this mode. Screens and components read everything from here. */
  daylight: DaylightTokens;
};

export type ThemeContextValue = POSTheme & {
  preference: ThemePreference;
  resolvedAppearance: ResolvedAppearance;
  isHydrated: boolean;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

export function resolveThemeMode(
  preference: ThemePreference,
  systemScheme: ColorSchemeName | null | undefined,
): ResolvedAppearance {
  if (preference !== 'system') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function createTheme(mode: ResolvedAppearance): POSTheme {
  return { mode, isDark: mode === 'dark', daylight: getDaylightTokens(mode) };
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  preference: controlledPreference,
  storage = appearancePreferenceStorage,
}: React.PropsWithChildren<{
  preference?: ThemePreference;
  storage?: AppearancePreferenceStorage;
}>) {
  const systemScheme = useColorScheme();
  const [storedPreference, setStoredPreference] = useState<ThemePreference>(defaultThemePreference);
  const [isHydrated, setIsHydrated] = useState(controlledPreference !== undefined);
  const preference = controlledPreference ?? storedPreference;
  const mode = resolveThemeMode(preference, systemScheme);
  const theme = useMemo(() => createTheme(mode), [mode]);

  useEffect(() => {
    if (controlledPreference !== undefined) {
      setIsHydrated(true);
      return;
    }

    let active = true;
    setIsHydrated(false);

    async function restorePreference() {
      try {
        const value = await storage.read();
        if (active) setStoredPreference(parseThemePreference(value));
      } catch {
        if (active) setStoredPreference(defaultThemePreference);
      } finally {
        if (active) setIsHydrated(true);
      }
    }

    void restorePreference();

    return () => {
      active = false;
    };
  }, [controlledPreference, storage]);

  const setPreference = useCallback(
    async (nextPreference: ThemePreference) => {
      setStoredPreference(nextPreference);

      try {
        await storage.write(nextPreference);
      } catch {
        // The valid in-memory preference remains active for this session.
      }
    },
    [storage],
  );

  const context = useMemo<ThemeContextValue>(
    () => ({
      ...theme,
      preference,
      resolvedAppearance: mode,
      isHydrated,
      setPreference,
    }),
    [isHydrated, mode, preference, setPreference, theme],
  );

  return (
    <ThemeContext.Provider value={context}>
      <View style={[styles.root, { backgroundColor: theme.daylight.colors.background }]}>
        {isHydrated ? children : <StaticRestoring theme={theme} />}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}

/**
 * Renders children in a fixed light or dark theme without touching the stored preference. Used by the dev component gallery to show both modes on one screen.
 */
export function ThemeModeOverride({
  mode,
  children,
}: React.PropsWithChildren<{ mode: ResolvedAppearance }>) {
  const parent = useTheme();
  const value = useMemo<ThemeContextValue>(
    () => ({ ...parent, ...createTheme(mode), resolvedAppearance: mode }),
    [parent, mode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() {
  const { preference, resolvedAppearance, isHydrated, setPreference } = useTheme();
  return { preference, resolvedAppearance, isHydrated, setPreference };
}

/**
 * Shown for the instant before the saved appearance is read: the launch background, the sun mark
 * and the wordmark. It is drawn here from the theme values (not from the Daylight components,
 * which read this provider), never spins and never moves.
 */
function StaticRestoring({ theme }: { theme: POSTheme }) {
  const { colors, type } = theme.daylight;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Restoring appearance"
      style={styles.restoring}
    >
      <Svg width={96} height={56} viewBox="0 0 136 80" accessibilityElementsHidden>
        <Path
          d="M12 72 A56 64 0 0 1 124 72"
          fill="none"
          stroke={colors.ink}
          strokeWidth={11}
          strokeLinecap="round"
        />
        <Circle cx={68} cy={8} r={19} fill={colors.accent} />
      </Svg>
      <Text style={[type.heading, { color: colors.textPrimary }]}>POS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  restoring: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
});
