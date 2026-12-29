import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export type StripDay = {
  /** 1 is Monday. */
  weekday: number;
  /** A short name of the workout on that day. Without it the letter of the day stays. */
  name?: string;
  look?: 'accent' | 'dusk' | 'success' | 'quiet';
};

/** A small picture of a week: which days are for training, and with what. Said in words nearby. */
export function WeekStrip({ days, small = false }: { days: readonly StripDay[]; small?: boolean }) {
  const { colors } = useTheme().daylight;
  const looks = {
    accent: [colors.accentSoft, 'accentStrong'],
    dusk: [colors.duskSoft, 'textPrimary'],
    success: [colors.successSoft, 'success'],
    quiet: [colors.accent, 'onAccent'],
  } as const;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', gap: small ? 3 : 5 }}
    >
      {letters.map((letter, index) => {
        const day = days.find((one) => one.weekday === index + 1);
        const [fill, text] = day
          ? looks[day.look ?? 'quiet']
          : ([colors.surfaceMuted, 'textSecondary'] as const);
        return (
          <View
            key={index}
            style={{
              flex: 1,
              height: small ? 26 : 32,
              borderRadius: small ? 8 : 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: fill,
            }}
          >
            <DayText
              variant="label"
              color={text}
              numberOfLines={1}
              allowFontScaling={false}
              style={{ fontSize: small ? 11 : 12, lineHeight: 16 }}
            >
              {day?.name ?? letter}
            </DayText>
          </View>
        );
      })}
    </View>
  );
}
