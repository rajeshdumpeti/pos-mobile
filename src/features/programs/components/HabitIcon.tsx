import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { DaylightColorToken } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { HabitKind } from '../types';

export type HabitIconName = HabitKind | 'flag' | 'plus';
type Shape = { paths: string[]; circles?: [number, number, number][]; rect?: number[] };

const shapes: Record<HabitIconName, Shape> = {
  sleep: { paths: ['M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'] },
  workout: { paths: ['M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10'] },
  food: {
    paths: [
      'M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11',
      'M17 13V3c-2.5 1-3.5 4-3.5 7 0 2 1.5 3 3.5 3zM17 13v8',
    ],
  },
  walk: {
    paths: ['M12.5 9l-1.5 5 3.5 2.5 1 4.5M11 14l-1.5 3.5L6.5 21M8 12l1.5-3 3-.5 2.5 3 2.5.8'],
    circles: [[13, 4.5, 1.8]],
  },
  read: {
    paths: [
      'M12 6.5C10 5 7 4.8 4 5.3v13c3-.5 6-.3 8 1.2 2-1.5 5-1.7 8-1.2v-13c-3-.5-6-.3-8 1.2z',
      'M12 6.5v13',
    ],
  },
  calm: {
    paths: [
      'M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
    ],
    circles: [[12, 12, 4]],
  },
  phone: { paths: ['M11 18h2'], rect: [7, 3, 10, 18, 2.5] },
  water: { paths: ['M12 3.5c3.5 4 6 7 6 10.2a6 6 0 0 1-12 0c0-3.200 2.500-6.200 6-10.200z'] },
  other: { paths: ['M8.500 12.300l2.400 2.400 4.600-5'], circles: [[12, 12, 8.5]] },
  flag: { paths: ['M6 21V4M6 5c4-2.500 7 2.500 12 0v9c-5 2.500-8-2.500-12 0'] },
  plus: { paths: ['M12 5v14M5 12h14'] },
};
const tones: Record<HabitIconName, [DaylightColorToken, DaylightColorToken]> = {
  sleep: ['duskSoft', 'dusk'],
  workout: ['accentSoft', 'accentStrong'],
  food: ['successSoft', 'success'],
  walk: ['duskSoft', 'dusk'],
  read: ['dangerSoft', 'danger'],
  calm: ['accentSoft', 'accentStrong'],
  phone: ['surfaceMuted', 'textSecondary'],
  water: ['duskSoft', 'dusk'],
  other: ['surfaceMuted', 'textSecondary'],
  flag: ['accentSoft', 'accentStrong'],
  plus: ['surfaceMuted', 'textSecondary'],
};

/** The tinted tile in front of a habit. Decorative: the row always says the habit's name. */
export function HabitIcon({ name, size = 36 }: { name: HabitIconName; size?: number }) {
  const { daylight } = useTheme();
  const [fill, stroke] = tones[name];
  const { paths, circles = [], rect } = shapes[name];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.31,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: daylight.colors[fill],
      }}
    >
      <Svg
        width={size * 0.53}
        height={size * 0.53}
        viewBox="0 0 24 24"
        fill="none"
        stroke={daylight.colors[stroke]}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {circles.map(([cx, cy, r]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
        {rect ? (
          <Rect x={rect[0]} y={rect[1]} width={rect[2]} height={rect[3]} rx={rect[4]} />
        ) : null}
        {paths.map((d) => (
          <Path key={d} d={d} />
        ))}
      </Svg>
    </View>
  );
}
