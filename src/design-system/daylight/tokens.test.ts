import {
  daylightArcDuskStartMinutes,
  daylightDarkColors,
  daylightLightColors,
  daylightRadii,
  daylightSizes,
  daylightSpacing,
  daylightType,
  getDaylightTokens,
  type DaylightColors,
  type DaylightMode,
} from './tokens';

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(1 + offset, 3 + offset), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}
function contrast(foreground: string, background: string): number {
  const [a, b] = [luminance(foreground), luminance(background)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const palettes: Record<DaylightMode, DaylightColors> = {
  light: daylightLightColors,
  dark: daylightDarkColors,
};

describe.each(['light', 'dark'] as const)('Daylight Pro tokens, %s', (mode) => {
  const c = palettes[mode];

  test('every text color passes 4.5:1 on background, surface and muted surface', () => {
    for (const text of [
      'textPrimary',
      'textSecondary',
      'textTertiary',
      'accentStrong',
      'success',
      'danger',
    ] as const) {
      for (const ground of ['background', 'surface', 'surfaceMuted'] as const) {
        expect({ text, ground, ratio: contrast(c[text], c[ground]) >= 4.5 }).toEqual({
          text,
          ground,
          ratio: true,
        });
      }
    }
  });

  test('text on tinted and filled surfaces passes 4.5:1', () => {
    const pairs: [keyof DaylightColors, keyof DaylightColors][] = [
      ['accentStrong', 'accentSoft'],
      ['success', 'successSoft'],
      ['danger', 'dangerSoft'],
      ['textPrimary', 'duskSoft'],
      ['textSecondary', 'duskSoft'],
      ['textPrimary', 'successSoft'],
      ['textPrimary', 'dangerSoft'],
      ['textPrimary', 'accentSoft'],
      ['onInk', 'ink'],
      ['onInkAccent', 'ink'],
      ['onAccent', 'accent'],
      ['coachText', 'coach'],
      ['coachTextSecondary', 'coach'],
      ['coachTextTertiary', 'coach'],
      ['accent', 'coach'],
    ];
    for (const [text, ground] of pairs) {
      expect({ text, ground, ok: contrast(c[text], c[ground]) >= 4.5 }).toEqual({
        text,
        ground,
        ok: true,
      });
    }
  });

  test('dusk, for icons and arcs, keeps 3:1 on surface and background', () => {
    expect(contrast(c.dusk, c.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.dusk, c.background)).toBeGreaterThanOrEqual(3);
  });

  test('has a value for every token and each is a hex or rgba color', () => {
    for (const [name, value] of Object.entries(c)) {
      expect({ name, ok: /^(#[0-9A-F]{6}|rgba\(.+\))$/i.test(value) }).toEqual({ name, ok: true });
    }
  });
});

test('light and dark define exactly the same token names', () => {
  expect(Object.keys(daylightDarkColors).sort()).toEqual(Object.keys(daylightLightColors).sort());
});

test('the Pro token additions match the spec table', () => {
  // Dark is #8B96A3, one step lighter than the Pro source (#8A95A2 measures 4.498:1 on surfaceMuted).
  expect([daylightLightColors.textTertiary, daylightDarkColors.textTertiary]).toEqual([
    '#606B78',
    '#8B96A3',
  ]);
  expect([daylightLightColors.onInk, daylightDarkColors.onInk]).toEqual(['#FFFFFF', '#12161D']);
  expect([daylightLightColors.coachBorder, daylightDarkColors.coachBorder]).toEqual([
    '#1D2430',
    '#3A3226',
  ]);
  expect([daylightLightColors.duskSoft, daylightDarkColors.duskSoft]).toEqual([
    '#ECECF7',
    '#22243A',
  ]);
  expect([daylightLightColors.dangerSoft, daylightDarkColors.dangerSoft]).toEqual([
    '#FDECEA',
    '#3A1F1E',
  ]);
  expect([daylightLightColors.circleRing, daylightDarkColors.circleRing]).toEqual([
    '#AAB3BD',
    '#5C6775',
  ]);
  expect([daylightLightColors.track, daylightDarkColors.track]).toEqual(['#E3E8ED', '#2A323E']);
  expect([daylightLightColors.glass, daylightDarkColors.glass]).toEqual([
    'rgba(255, 255, 255, 0.78)',
    'rgba(32, 39, 50, 0.72)',
  ]);
  expect([daylightLightColors.scrim, daylightDarkColors.scrim]).toEqual([
    'rgba(18, 22, 29, 0.42)',
    'rgba(0, 0, 0, 0.55)',
  ]);
});

test('the original Daylight tokens are unchanged', () => {
  expect(daylightLightColors).toMatchObject({
    background: '#F4F6F8',
    surface: '#FFFFFF',
    surfaceMuted: '#ECEFF2',
    border: '#E1E6EB',
    textPrimary: '#1D2430',
    textSecondary: '#55606E',
    ink: '#1D2430',
    coach: '#1D2430',
    accent: '#F2994A',
    accentStrong: '#A4500F',
    accentSoft: '#FCEBDD',
    dusk: '#3B3F8F',
    success: '#2F7A4F',
    successSoft: '#E7F2EC',
    danger: '#B42318',
  });
  expect(daylightDarkColors).toMatchObject({
    background: '#12161D',
    surface: '#1B212B',
    surfaceMuted: '#262E3A',
    border: '#2A323E',
    textPrimary: '#F1F3F6',
    textSecondary: '#9AA5B1',
    ink: '#F1F3F6',
    coach: '#1F2733',
    accentStrong: '#F5B27A',
    accentSoft: '#2A2219',
    dusk: '#6E73C9',
    success: '#5FC28A',
    successSoft: '#1C2D24',
    danger: '#F97066',
  });
});

/**
 * Known, documented non-text contrast in the Pro pictures (reported to the founder in RD-M1).
 * These are measured values pinned so a later change shows up here. They are below the 3:1 that
 * WCAG 1.4.11 asks of a control's boundary.
 */
test('records the Pro non-text contrast that is below 3:1', () => {
  expect(contrast(daylightLightColors.circleRing, daylightLightColors.surface)).toBeCloseTo(
    2.12,
    1,
  );
  expect(contrast(daylightLightColors.circleRing, daylightLightColors.background)).toBeCloseTo(
    1.96,
    1,
  );
  expect(contrast(daylightDarkColors.circleRing, daylightDarkColors.surface)).toBeCloseTo(2.81, 1);
  expect(
    contrast(daylightDarkColors.circleRing, daylightDarkColors.background),
  ).toBeGreaterThanOrEqual(3);
  expect(contrast(daylightDarkColors.onSuccess, daylightDarkColors.success)).toBeCloseTo(2.2, 1);
  expect(
    contrast(daylightLightColors.onSuccess, daylightLightColors.success),
  ).toBeGreaterThanOrEqual(4.5);
});

test('shape tokens follow the Pro board, with 22 for screen side padding', () => {
  expect(daylightRadii).toMatchObject({
    chip: 999,
    field: 16,
    row: 16,
    card: 22,
    sheet: 28,
    phone: 46,
    button: 27,
    coach: 26,
  });
  expect(Object.values(daylightSpacing).filter((v) => v !== 22)).toEqual([
    4, 8, 12, 16, 20, 24, 32,
  ]);
  expect(daylightSpacing.screen).toBe(22);
  expect(daylightSizes).toMatchObject({
    minTouchTarget: 44,
    button: 54,
    round: 56,
    tabBar: 62,
    circle: 26,
    circleHit: 44,
  });
});

test('type styles follow the Pro table and use Manrope for headings and Inter for text', () => {
  expect(daylightType.display).toMatchObject({
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 34,
    lineHeight: 40,
  });
  expect(daylightType.title).toMatchObject({
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 28,
    lineHeight: 34,
  });
  expect(daylightType.heading).toMatchObject({
    fontFamily: 'Manrope_700Bold',
    fontSize: 20,
    lineHeight: 26,
  });
  expect(daylightType.body).toMatchObject({
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    lineHeight: 22,
  });
  expect(daylightType.label).toMatchObject({
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    lineHeight: 20,
  });
  expect(daylightType.caption).toMatchObject({
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  });
  expect(daylightType.overline).toMatchObject({
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 11,
    lineHeight: 14,
  });
  for (const style of Object.values(daylightType)) {
    expect(style.fontFamily).toMatch(/^(Manrope|Inter)_/);
  }
});

test('the theme exposes Daylight tokens for the resolved mode, and the arc turns dusk at 5 PM', () => {
  expect(getDaylightTokens('dark').colors).toBe(daylightDarkColors);
  expect(getDaylightTokens('light').mode).toBe('light');
  expect(daylightArcDuskStartMinutes).toBe(1020);
});
