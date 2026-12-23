import {
  backdropAt,
  parseHex,
  ringFadeEnd,
  ringFadeIn,
  ringFadeStops,
  ringVisibilityAt,
} from './components/glassMesh';
import {
  daylightTimeOfDay,
  getDaylightTokens,
  type DaylightMode,
  type DaylightTimeOfDay,
} from './tokens';

type Rgb = [number, number, number];
type Rgba = [number, number, number, number];

function parse(color: string): Rgba {
  const rgba = /rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([0-9.]+)\s*\)/.exec(color);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), Number(rgba[4])];
  const [r, g, b] = parseHex(color);
  const alpha = color.replace('#', '').length === 8 ? parseInt(color.slice(7, 9), 16) / 255 : 1;
  return [r, g, b, alpha];
}
function over(top: string | Rgba, bottom: Rgb): Rgb {
  const [r, g, b, a] = typeof top === 'string' ? parse(top) : top;
  return [r * a + bottom[0] * (1 - a), g * a + bottom[1] * (1 - a), b * a + bottom[2] * (1 - a)];
}
function luminance([r, g, b]: Rgb) {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrast(a: Rgb, b: Rgb) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
const solid = (color: string): Rgb => {
  const [r, g, b] = parse(color);
  return [r, g, b];
};

const modes: DaylightMode[] = ['light', 'dark'];
const times: DaylightTimeOfDay[] = ['morning', 'afternoon', 'evening'];

/** The hard gate for glass surfaces: every blob and the halo at full strength, stacked on the page base. */
function stackedBackdrop(mode: DaylightMode, time: DaylightTimeOfDay): Rgb {
  const { layered } = getDaylightTokens(mode);
  let color = solid(layered.pageBase);
  for (const blob of layered.mesh[time]) color = over([...parseHex(blob.color), blob.alpha], color);
  return over([...parseHex(layered.halo.color), layered.halo.alpha], color);
}

describe.each(modes)('Layered Glass contrast, %s', (mode) => {
  const t = getDaylightTokens(mode);
  const { colors, layered } = t;
  const textColors = {
    textPrimary: colors.textPrimary,
    textSecondary: colors.textSecondary,
    textTertiary: colors.textTertiary,
    accentStrong: colors.accentStrong,
    success: colors.success,
  };

  describe.each(times)('%s', (time) => {
    const back = stackedBackdrop(mode, time);
    const glassCard = over(layered.cardFill, back);
    const raisedRow = over(layered.raisedFill, glassCard);
    const surfaces: Record<string, Rgb> = {
      'glass card': glassCard,
      'glass card (solid fallback)': over(layered.solidFill, back),
      'success card': over(layered.successFill, back),
      'raised row': raisedRow,
      'raised row (solid fallback)': over(layered.solidFill, over(layered.solidFill, back)),
    };

    test.each(Object.entries(surfaces))('text on %s is at least 4.5:1', (_name, surface) => {
      for (const [token, color] of Object.entries(textColors)) {
        // Success green is only drawn on the success tint and on the raised/glass cards for ticks.
        expect({ token, ratio: contrast(solid(color), surface) >= 4.5 }).toEqual({
          token,
          ratio: true,
        });
      }
    });

    test('header text on the real colour field is at least 4.5:1', () => {
      // Bare text has no card behind it, so it is measured where the blobs really are: the date
      // and greeting area of a 390 x 844 screen. Stacking every blob at one point would need the
      // blobs to be almost invisible (about 2.2 to 3.3:1 for secondary text), which they never are.
      const width = 390;
      const height = 844;
      const header = { x: width - 44, y: 59 };
      for (let y = 59; y <= 150; y += 6) {
        for (let x = 22; x <= 320; x += 10) {
          const point = backdropAt(layered, time, x, y, width, height, header);
          expect(contrast(solid(colors.textPrimary), point)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(solid(colors.textSecondary), point)).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    test('tab icons are at least 3:1 on the bar, the selected pill and the solid fallback', () => {
      const bar = over(layered.tabBarFill, back);
      const capsule = solid(colors.accentSoft);
      const flat = over(layered.solidFill, solid(colors.background));
      const flatCapsule = solid(colors.accentSoft);
      expect(contrast(solid(colors.textSecondary), bar)).toBeGreaterThanOrEqual(3);
      expect(contrast(solid(colors.accentStrong), capsule)).toBeGreaterThanOrEqual(3);
      expect(contrast(solid(colors.textSecondary), flat)).toBeGreaterThanOrEqual(3);
      expect(contrast(solid(colors.accentStrong), flatCapsule)).toBeGreaterThanOrEqual(3);
      // The labels keep the stricter 4.5:1 on the same surfaces.
      expect(contrast(solid(colors.textSecondary), flat)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(solid(colors.accentStrong), flatCapsule)).toBeGreaterThanOrEqual(4.5);
    });

    test('UI-M1 switches, log tiles and the selected tab keep their contrast', () => {
      const card = glassCard;
      const solidCard = over(layered.solidFill, back);
      for (const surface of [card, solidCard]) {
        // Switch: the off track and the on track against the card (non-text 3:1).
        expect(contrast(solid(colors.circleRing), surface)).toBeGreaterThanOrEqual(3);
        expect(contrast(solid(colors.success), surface)).toBeGreaterThanOrEqual(3);
      }
      // The thumb against both tracks.
      expect(contrast(solid(colors.surface), solid(colors.success))).toBeGreaterThanOrEqual(3);
      expect(contrast(solid(colors.surface), solid(colors.circleRing))).toBeGreaterThanOrEqual(3);
      // Value pills and log tiles are `surface`: their text and icons, and the pill on the card.
      for (const token of ['textPrimary', 'textSecondary'] as const)
        expect(contrast(solid(colors[token]), solid(colors.surface))).toBeGreaterThanOrEqual(4.5);
      // Inactive tile icons sit on a soft tint.
      for (const tint of ['accentSoft', 'successSoft', 'surfaceMuted'] as const)
        expect(contrast(solid(colors.textSecondary), solid(colors[tint]))).toBeGreaterThanOrEqual(
          3,
        );
      // Selected tab: strong accent on the accentSoft pill, and the pill itself on the bar.
      expect(contrast(solid(colors.accentStrong), solid(colors.accentSoft))).toBeGreaterThanOrEqual(
        4.5,
      );
      // Date, Starts and Ends pills (surfaceMuted): their text 4.5:1, the chevron 3:1.
      expect(
        contrast(solid(colors.textPrimary), solid(colors.surfaceMuted)),
      ).toBeGreaterThanOrEqual(4.5);
      // Rows in the Today card: text on the orange highlight and the green completed rows,
      // and the circle against each.
      for (const tint of ['accentSoft', 'successSoft'] as const) {
        for (const token of ['textPrimary', 'accentStrong'] as const)
          if (!(tint === 'successSoft' && token === 'accentStrong'))
            expect(contrast(solid(colors[token]), solid(colors[tint]))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(solid(colors.circleRing), solid(colors[tint]))).toBeGreaterThanOrEqual(3);
      }
      expect(contrast(solid(colors.success), solid(colors.successSoft))).toBeGreaterThanOrEqual(
        4.5,
      );
      // UI-M7: the raised row and the white NEXT pill (surface), the Later and Plan my day text on
      // the dark coach surface.
      for (const token of ['textPrimary', 'textSecondary', 'accentStrong'] as const)
        expect(contrast(solid(colors[token]), solid(colors.surface))).toBeGreaterThanOrEqual(4.5);
      for (const token of ['coachText', 'coachTextSecondary'] as const)
        expect(contrast(solid(colors[token]), solid(colors.coach))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(solid(colors.onAccent), solid(colors.accent))).toBeGreaterThanOrEqual(4.5);
      // The Priority text under a row title and the green "N completed" text.
      expect(contrast(solid(colors.accentStrong), card)).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(solid(colors.success), over(layered.successFill, back)),
      ).toBeGreaterThanOrEqual(4.5);
    });

    test('text on a card stays at least 4.5:1 with a ring at full strength under it', () => {
      // The rings are drawn behind the glass. Worst case: a ring at its full alpha under the
      // stacked backdrop, then the card on top (or the solid fallback, which hides it).
      const ring = over([...parseHex(layered.ring.color), layered.ring.alpha], back);
      const underRing = over(layered.cardFill, ring);
      for (const [token, color] of Object.entries(textColors))
        expect({ token, ok: contrast(solid(color), underRing) >= 4.5 }).toEqual({
          token,
          ok: true,
        });
    });

    test('empty completion circles are at least 3:1 on cards and rows', () => {
      expect(contrast(solid(colors.circleRing), glassCard)).toBeGreaterThanOrEqual(3);
      expect(contrast(solid(colors.circleRing), raisedRow)).toBeGreaterThanOrEqual(3);
    });

    test('tab bar labels are at least 4.5:1, selected label on its capsule too', () => {
      const bar = over(layered.tabBarFill, back);
      expect(contrast(solid(colors.textSecondary), bar)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(solid(colors.accentStrong), bar)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(solid(colors.accentStrong), solid(colors.accentSoft))).toBeGreaterThanOrEqual(
        4.5,
      );
      const flat = over(layered.solidFill, solid(colors.background));
      expect(contrast(solid(colors.accentStrong), flat)).toBeGreaterThanOrEqual(4.5);
    });
  });

  test('Coach text is at least 4.5:1 on the gradient and its corner glow', () => {
    for (const stop of layered.coachGradient) {
      const base = solid(stop);
      const glow = over(layered.coachGlow, base);
      for (const ground of [base, glow]) {
        for (const text of [
          colors.coachText,
          colors.coachTextSecondary,
          colors.coachTextTertiary,
          colors.accent,
        ]) {
          expect(contrast(solid(text), ground)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  test('the orb icon is at least 4.5:1 on the accent fill', () => {
    expect(contrast(solid(colors.onAccent), solid(colors.accent))).toBeGreaterThanOrEqual(4.5);
  });

  test('real blob positions are never worse than the stacked gate', () => {
    // 390 x 844 screen, avatar at the top right. Sample a grid: the real backdrop (blobs where they
    // really are) must give at least the contrast the stacked worst case gives.
    const width = 390;
    const height = 844;
    const header = { x: width - 44, y: 56 };
    for (const time of times) {
      const stackedRatio = contrast(solid(colors.textSecondary), stackedBackdrop(mode, time));
      let worst = Infinity;
      for (let y = 0; y <= height; y += 40) {
        for (let x = 0; x <= width; x += 30) {
          const point = backdropAt(layered, time, x, y, width, height, header);
          worst = Math.min(worst, contrast(solid(colors.textSecondary), point));
        }
      }
      expect(worst).toBeGreaterThanOrEqual(stackedRatio - 0.001);
    }
  });
});

describe('header ornament rings fade out below the header', () => {
  test.each([115, 127, 140])('with the header ending at %i pt', (bottom) => {
    expect(ringVisibilityAt(0, bottom)).toBe(0);
    expect(ringVisibilityAt(bottom, bottom)).toBe(0);
    expect(ringVisibilityAt(bottom - 30, bottom)).toBe(0);
    expect(ringVisibilityAt(bottom + ringFadeIn, bottom)).toBe(1);
    expect(ringVisibilityAt(ringFadeEnd, bottom)).toBe(0);
    expect(ringVisibilityAt(ringFadeEnd + 100, bottom)).toBe(0);
    for (let y = bottom + 1; y < ringFadeEnd; y++) {
      expect(ringVisibilityAt(y, bottom)).toBeGreaterThan(0);
      expect(ringVisibilityAt(y, bottom)).toBeLessThanOrEqual(1);
    }
  });

  test('the gradient stops follow the same curve', () => {
    const bottom = 120;
    const stops = ringFadeStops(bottom)!;
    expect(stops[0]).toEqual({ offset: 0, visibility: 0 });
    expect(stops[stops.length - 1]).toEqual({ offset: 1, visibility: 0 });
    for (const stop of stops)
      expect(ringVisibilityAt(bottom + stop.offset * (ringFadeEnd - bottom), bottom)).toBeCloseTo(
        stop.visibility,
        5,
      );
  });

  test('a header that reaches the fade end leaves no rings at all', () => {
    expect(ringFadeStops(ringFadeEnd - ringFadeIn)).toBeUndefined();
    expect(ringFadeStops(260)).toBeUndefined();
    expect(ringVisibilityAt(210, 260)).toBe(0);
  });
});

test('time of day follows the 5 AM, 11 AM and 5 PM switches', () => {
  expect(daylightTimeOfDay(4 * 60 + 59)).toBe('evening');
  expect(daylightTimeOfDay(5 * 60)).toBe('morning');
  expect(daylightTimeOfDay(10 * 60 + 59)).toBe('morning');
  expect(daylightTimeOfDay(11 * 60)).toBe('afternoon');
  expect(daylightTimeOfDay(16 * 60 + 59)).toBe('afternoon');
  expect(daylightTimeOfDay(17 * 60)).toBe('evening');
});

describe.each(modes)('RD-M7 shared colour field behind every screen, %s', (mode) => {
  const { colors, layered } = getDaylightTokens(mode);
  const bareText = {
    textPrimary: colors.textPrimary,
    textSecondary: colors.textSecondary,
    textTertiary: colors.textTertiary,
    accentStrong: colors.accentStrong,
    success: colors.success,
    danger: colors.danger,
  };
  const nonText = { circleRing: colors.circleRing, fieldBorder: colors.fieldBorder };

  test.each(times)(
    'bare text is at least 4.5:1 and empty circles and input edges 3:1 at the worst point of the whole screen, %s',
    (time) => {
      // The field is behind every screen, so any bare element can sit on any point. No halo here:
      // the halo only sits behind the header, which the Layered Glass tests above already cover.
      const away = { x: -9999, y: -9999 };
      const worst: Record<string, number> = {};
      for (let y = 0; y <= 844; y += 20) {
        for (let x = 0; x <= 390; x += 15) {
          const point = backdropAt(layered, time, x, y, 390, 844, away);
          for (const [name, color] of Object.entries({ ...bareText, ...nonText }))
            worst[name] = Math.min(worst[name] ?? Infinity, contrast(solid(color), point));
        }
      }
      for (const name of Object.keys(bareText))
        expect({ name, ok: worst[name]! >= 4.5 }).toEqual({ name, ok: true });
      for (const name of Object.keys(nonText))
        expect({ name, ok: worst[name]! >= 3 }).toEqual({ name, ok: true });
    },
  );

  test('the glass sheet holds every text colour over the brightest and darkest app under it', () => {
    const scrim = parse(colors.scrim);
    for (const under of [
      [255, 255, 255],
      [0, 0, 0],
    ] as Rgb[]) {
      const sheet = over(layered.sheetFill, over(scrim, under));
      for (const color of Object.values(bareText))
        expect(contrast(solid(color), sheet)).toBeGreaterThanOrEqual(4.5);
      for (const color of Object.values(nonText))
        expect(contrast(solid(color), sheet)).toBeGreaterThanOrEqual(3);
    }
  });

  test('the glass sheet solid fallback is the surface colour and holds the same text', () => {
    for (const color of Object.values(bareText))
      expect(contrast(solid(color), solid(colors.surface))).toBeGreaterThanOrEqual(4.5);
  });
});
