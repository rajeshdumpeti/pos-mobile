import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Daylight + Daylight Pro tokens (RD-M1). Values come from `docs/design/pro/source/system.html`
 * and the "Daylight Pro" section of `docs/design/daylight-spec.md`. Components use token names
 * only. These sit beside the older `@/design-system/tokens`; those are removed in RD-M5.
 */
export type DaylightMode = 'light' | 'dark';

export type DaylightColors = {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  /** Third-level text. Passes 4.5:1 on background, surface and surfaceMuted. */
  textTertiary: string;
  /** Primary button fill, selected chip, Add button. */
  ink: string;
  /** Text and icons on `ink`. */
  onInk: string;
  /**
   * Orange text on `ink` (the Toast action). Not in the Pro table: `ink` is a light pill in dark
   * mode, where the Pro orange is about 2:1, so dark mode uses the light-mode strong orange.
   */
  onInkAccent: string;
  coach: string;
  coachBorder: string;
  /** Text on the Coach card. The card is dark in both modes. */
  coachText: string;
  coachTextSecondary: string;
  coachTextTertiary: string;
  coachActionDisabled: string;
  /** Sunrise orange: the sun, voice, Coach button, unread dot. Fill and icon only, never text. */
  accent: string;
  /** Text and icons on `accent`. */
  onAccent: string;
  /** Orange that passes as text: priority, NOW, links, selected tab. */
  accentStrong: string;
  accentSoft: string;
  /** Evening arc, Review. Icons and arcs only: dark dusk is 3.8:1, which is too low for text. */
  dusk: string;
  duskSoft: string;
  /** Text on a `dusk` fill (the avatar initial). */
  onDusk: string;
  success: string;
  /** Check mark on a `success` fill. */
  onSuccess: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  /** Empty completion circle. At least 3:1 on surface, background and surfaceMuted. */
  circleRing: string;
  /** Edge of a text input or code box at rest. At least 3:1 on surface, background and surfaceMuted. */
  fieldBorder: string;
  /** Arc and progress tracks. */
  track: string;
  /** Glass tab bar fill, used over a blur. */
  glass: string;
  glassBorder: string;
  /** Sheet backdrop. */
  scrim: string;
};

export const daylightLightColors: DaylightColors = {
  background: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEFF2',
  border: '#E1E6EB',
  textPrimary: '#1D2430',
  textSecondary: '#55606E',
  textTertiary: '#606B78',
  ink: '#1D2430',
  onInk: '#FFFFFF',
  onInkAccent: '#F2994A',
  coach: '#1D2430',
  coachBorder: '#1D2430',
  coachText: '#FFFFFF',
  coachTextSecondary: '#C9D1DA',
  coachTextTertiary: '#9AA5B1',
  coachActionDisabled: '#3A4350',
  accent: '#F2994A',
  onAccent: '#1D2430',
  accentStrong: '#A4500F',
  accentSoft: '#FCEBDD',
  dusk: '#3B3F8F',
  duskSoft: '#ECECF7',
  onDusk: '#FFFFFF',
  success: '#2F7A4F',
  onSuccess: '#FFFFFF',
  successSoft: '#E7F2EC',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  // Pro source #AAB3BD (2.12:1 on surface). Founder decision: at least 3:1 on every ground.
  circleRing: '#808B97',
  fieldBorder: '#808B97',
  track: '#E3E8ED',
  glass: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.9)',
  scrim: 'rgba(18, 22, 29, 0.42)',
};

export const daylightDarkColors: DaylightColors = {
  background: '#12161D',
  surface: '#1B212B',
  surfaceMuted: '#262E3A',
  border: '#2A323E',
  textPrimary: '#F1F3F6',
  textSecondary: '#9AA5B1',
  // Pro source says #8A95A2, which measures 4.498:1 on surfaceMuted. One step lighter passes.
  textTertiary: '#8B96A3',
  ink: '#F1F3F6',
  onInk: '#12161D',
  onInkAccent: '#A4500F',
  coach: '#1F2733',
  coachBorder: '#3A3226',
  coachText: '#FFFFFF',
  coachTextSecondary: '#C9D1DA',
  coachTextTertiary: '#9AA5B1',
  coachActionDisabled: '#3A4350',
  accent: '#F2994A',
  onAccent: '#1D2430',
  accentStrong: '#F5B27A',
  accentSoft: '#2A2219',
  // Was #6E73C9 (white on it 4.23:1). #676CC3 gives the avatar initial 4.66:1 and keeps 3.26:1 for
  // dusk icons on `duskSoft`.
  dusk: '#676CC3',
  duskSoft: '#22243A',
  onDusk: '#FFFFFF',
  success: '#5FC28A',
  // Pro source is white (about 2.2:1 on this green). Founder decision: dark ink.
  onSuccess: '#12161D',
  successSoft: '#1C2D24',
  danger: '#F97066',
  dangerSoft: '#3A1F1E',
  // Pro source #5C6775. Founder chose #6B7684, which is 2.965:1 on surfaceMuted; one step lighter
  // passes 3:1 on surface, background and surfaceMuted.
  circleRing: '#6C7785',
  fieldBorder: '#6C7785',
  track: '#2A323E',
  glass: 'rgba(32, 39, 50, 0.72)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
  scrim: 'rgba(0, 0, 0, 0.55)',
};

export type DaylightColorToken = keyof DaylightColors;

/** Font family names registered by `useDaylightFonts` (the Expo Google Fonts names). */
export const daylightFontFamilies = {
  manropeBold: 'Manrope_700Bold',
  manropeExtraBold: 'Manrope_800ExtraBold',
  interRegular: 'Inter_400Regular',
  interMedium: 'Inter_500Medium',
  interSemiBold: 'Inter_600SemiBold',
  interBold: 'Inter_700Bold',
  interExtraBold: 'Inter_800ExtraBold',
} as const;

const f = daylightFontFamilies;

/**
 * Type styles. The first seven rows are the "Type" table on the Pro system board. The rest are
 * the sizes the Pro frames use inside components. Custom fonts carry their weight in the family
 * name, so no `fontWeight` here.
 */
export const daylightType = {
  display: { fontFamily: f.manropeExtraBold, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: f.manropeExtraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.56 },
  heading: { fontFamily: f.manropeBold, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: f.interRegular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: f.interSemiBold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: f.interSemiBold, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: f.interExtraBold, fontSize: 11, lineHeight: 14, letterSpacing: 1.54 },
  /** Score number. */
  metric: {
    fontFamily: f.manropeExtraBold,
    fontSize: 34,
    lineHeight: 36,
    letterSpacing: -0.68,
    fontVariant: ['tabular-nums'],
  },
  /** Coach headline, sheet titles. */
  headline: { fontFamily: f.manropeExtraBold, fontSize: 18, lineHeight: 24 },
  button: { fontFamily: f.interBold, fontSize: 16, lineHeight: 20 },
  buttonCompact: { fontFamily: f.interBold, fontSize: 14, lineHeight: 18 },
  /** Tab bar labels, "Why this?". */
  tab: { fontFamily: f.interBold, fontSize: 12, lineHeight: 16 },
  /** NOW / NEXT / LATER / PRIORITY. */
  tag: { fontFamily: f.interExtraBold, fontSize: 10, lineHeight: 12, letterSpacing: 0.8 },
  /** Coach reason line. */
  support: { fontFamily: f.interMedium, fontSize: 13, lineHeight: 19 },
  /** Text inside a form field. */
  field: { fontFamily: f.interMedium, fontSize: 17, lineHeight: 22 },
  /** List row title (inbox, profile). */
  rowTitle: { fontFamily: f.interSemiBold, fontSize: 17, lineHeight: 22 },
  /** Larger body copy in state cards. */
  bodyLarge: { fontFamily: f.interRegular, fontSize: 16, lineHeight: 24 },
  /** State card and empty state titles, sheet titles. */
  cardTitle: { fontFamily: f.manropeExtraBold, fontSize: 22, lineHeight: 28, letterSpacing: -0.22 },
  /** Day number in the date strip. */
  dateNumber: { fontFamily: f.manropeExtraBold, fontSize: 22, lineHeight: 26 },
  /** "Why this?", "Not now" and other text actions inside cards. */
  link: { fontFamily: f.interSemiBold, fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;
export type DaylightTypeToken = keyof typeof daylightType;

export const daylightSpacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  /** Screen side padding. */
  screen: 22,
} as const;
export type DaylightSpacingToken = keyof typeof daylightSpacing;

export const daylightRadii = {
  chip: 999,
  field: 16,
  row: 16,
  card: 22,
  sheet: 28,
  phone: 46,
  button: 27,
  compactButton: 20,
  coach: 26,
  summary: 24,
  planCard: 18,
  banner: 16,
  tabBar: 31,
  round: 28,
} as const;
export type DaylightRadiusToken = keyof typeof daylightRadii;

export const daylightSizes = {
  minTouchTarget: 44,
  button: 54,
  compactButton: 40,
  chip: 40,
  circleHit: 44,
  circle: 26,
  circleBorder: 2,
  round: 56,
  tabBar: 62,
  tabBarSideInset: 16,
  tabBarBottomInset: 18,
  planCardStripe: 4,
  rowMinHeight: 52,
  toast: 48,
} as const;

export type DaylightElevation = {
  flat: ViewStyle;
  card: ViewStyle;
  float: ViewStyle;
  sheet: ViewStyle;
  coach: ViewStyle;
  accentGlow: ViewStyle;
};

/**
 * React Native shadows have no spread, so these approximate the CSS box-shadows in the Pro
 * source (for example `0 10px 30px -14px`): the offset is shortened to account for the negative
 * spread.
 */
const shadow = (
  color: string,
  opacity: number,
  radius: number,
  offsetY: number,
  elevation: number,
): ViewStyle => ({
  shadowColor: color,
  shadowOpacity: opacity,
  shadowRadius: radius,
  shadowOffset: { width: 0, height: offsetY },
  elevation,
});

export const daylightLightElevation: DaylightElevation = {
  flat: {},
  card: shadow('#141E2D', 0.06, 2, 1, 1),
  float: shadow('#141E2D', 0.22, 14, 6, 6),
  sheet: shadow('#141E2D', 0.26, 24, -8, 12),
  coach: shadow('#1D2430', 0.4, 16, 10, 8),
  accentGlow: shadow('#F2994A', 0.5, 12, 6, 6),
};
export const daylightDarkElevation: DaylightElevation = {
  flat: {},
  card: shadow('#000000', 0.3, 2, 1, 1),
  float: shadow('#000000', 0.55, 14, 6, 6),
  sheet: shadow('#000000', 0.5, 24, -8, 12),
  coach: shadow('#000000', 0.5, 16, 10, 8),
  accentGlow: shadow('#F2994A', 0.4, 12, 6, 6),
};

export type DaylightTokens = {
  mode: DaylightMode;
  colors: DaylightColors;
  type: typeof daylightType;
  spacing: typeof daylightSpacing;
  radii: typeof daylightRadii;
  sizes: typeof daylightSizes;
  elevation: DaylightElevation;
};

const lightTokens: DaylightTokens = {
  mode: 'light',
  colors: daylightLightColors,
  type: daylightType,
  spacing: daylightSpacing,
  radii: daylightRadii,
  sizes: daylightSizes,
  elevation: daylightLightElevation,
};
const darkTokens: DaylightTokens = {
  ...lightTokens,
  mode: 'dark',
  colors: daylightDarkColors,
  elevation: daylightDarkElevation,
};

export function getDaylightTokens(mode: DaylightMode): DaylightTokens {
  return mode === 'dark' ? darkTokens : lightTokens;
}

/** The sun arc is accent until this hour, then dusk (spec: "Time-of-day accent"). */
export const daylightArcDuskStartMinutes = 17 * 60;
