import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { proteinDays, type WeekFood } from '../logic/weekFood';

const HEIGHT = 92;

/** Seven small bars for a card. Its words are on the card, so this is only a picture. */
export function ProteinWeek({ food, width }: { food: WeekFood; width: number }) {
  const { colors } = useTheme().daylight;
  const goal = food.settings.protein_goal_grams;
  const totals = proteinDays(food);
  const top = Math.max(goal, ...totals.map((total) => total?.value ?? 0)) * 1.05;
  const bar = Math.min(16, (width - 6 * 5) / 7);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 5 }}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: (goal / top) * HEIGHT,
          borderTopWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: colors.fieldBorder,
        }}
      />
      {food.dates.map((date, index) => {
        const total = totals[index];
        const box = { width: bar, borderRadius: 5 } as const;
        if (date > food.today)
          return <View key={date} style={{ ...box, height: 4, backgroundColor: colors.track }} />;
        return total ? (
          <View
            key={date}
            style={{
              ...box,
              height: Math.max(4, (total.value / top) * HEIGHT),
              backgroundColor: colors.success,
              opacity: date === food.today ? 1 : 0.65,
            }}
          />
        ) : (
          <View
            key={date}
            style={{
              ...box,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: colors.fieldBorder,
            }}
          >
            <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1}>
              ?
            </DayText>
          </View>
        );
      })}
    </View>
  );
}
