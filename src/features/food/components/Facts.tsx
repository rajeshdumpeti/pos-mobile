import { View } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { allNutrients, nutrientWords, totalLabel, totalOf, totalSpoken } from '../logic/numbers';
import type { FoodPortion } from '../types';

/** All five numbers in one line. */
export function Facts({
  portions,
  hideCalories,
}: {
  portions: readonly FoodPortion[];
  hideCalories: boolean;
}) {
  return (
    <GlassCard radius={20} style={{ flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 12 }}>
      {allNutrients
        .filter((nutrient) => nutrient !== 'calories' || !hideCalories)
        .map((nutrient) => {
          const total = totalOf(portions, nutrient);
          const unknown = total.atLeast && total.value === 0;
          const { name } = nutrientWords[nutrient];
          return (
            <View
              key={nutrient}
              accessible
              accessibilityLabel={`${name}, ${unknown ? 'not known' : totalSpoken(total, nutrient)}`}
              style={{ flexGrow: 1, minWidth: 58, alignItems: 'center', gap: 1 }}
            >
              <DayText variant="headline" style={{ fontVariant: ['tabular-nums'] }}>
                {unknown ? '?' : totalLabel(total)}
              </DayText>
              <DayText variant="caption" color="textSecondary">
                {nutrient === 'calories' ? 'kcal' : name}
              </DayText>
            </View>
          );
        })}
    </GlassCard>
  );
}
