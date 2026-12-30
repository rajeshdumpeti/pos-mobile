import type { ReactNode } from 'react';
import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { valueOf, wholeNumber } from '../logic/numbers';
import type { FoodPortion, Nutrient } from '../types';
import { FoodPicture } from './FoodPicture';

const label = (portion: FoodPortion, nutrient: Nutrient) => {
  const value = valueOf(portion, nutrient);
  return value === null ? '?' : wholeNumber(value);
};
/** "143 kcal · P 13 · C 1 · Fiber 0 g". A question mark is a number that nobody knows. */
export const numbersLine = (portion: FoodPortion, hideCalories: boolean) =>
  `${hideCalories ? '' : `${label(portion, 'calories')} kcal · `}P ${label(portion, 'protein')} · C ${label(portion, 'carbs')} · Fiber\u00a0${label(portion, 'fiber')}\u00a0g`;

export function FoodRow({
  picture,
  title,
  lines,
  spoken,
  onPress,
  trailing,
  first = false,
  bright = false,
}: {
  picture: string;
  title: string;
  lines: readonly string[];
  spoken?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  first?: boolean;
  /** Just added. */
  bright?: boolean;
}) {
  const { daylight } = useTheme();
  const words = (
    <>
      <FoodPicture picture={picture} />
      <View style={{ flex: 1, gap: 1 }}>
        <DayText variant="label">{title}</DayText>
        {lines.filter(Boolean).map((line) => (
          <DayText key={line} variant="support" color="textSecondary" style={{ lineHeight: 17 }}>
            {line}
          </DayText>
        ))}
      </View>
    </>
  );
  const box = {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  } as const;
  const spokenLabel = spoken ?? [title, ...lines].filter(Boolean).join(', ');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 4,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: daylight.layered.divider,
        backgroundColor: bright ? daylight.colors.accentSoft : undefined,
      }}
    >
      {onPress ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={spokenLabel}
          onPress={onPress}
          radius={16}
          outerStyle={{ flex: 1 }}
          style={box}
        >
          {words}
        </Touch>
      ) : (
        <View accessible accessibilityLabel={spokenLabel} style={[box, { flex: 1 }]}>
          {words}
        </View>
      )}
      {trailing}
    </View>
  );
}
