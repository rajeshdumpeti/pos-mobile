import { View } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { mealNames, minuteLabel } from '../logic/day';
import {
  amountLabel,
  portionsOf,
  totalLabel,
  totalOf,
  valueOf,
  wholeNumber,
} from '../logic/numbers';
import type { FoodEntry, Meal } from '../types';
import { AmountStep } from './AmountStep';
import { FoodRow } from './FoodRow';
import { SmallButton } from './SmallButton';

/** One meal: when, its numbers, and every food with − and +. */
export function MealCard({
  meal,
  entries,
  hideCalories,
  sameLabel,
  bright,
  onAdd,
  onSame,
  onMeal,
  onEntry,
  onAmount,
}: {
  meal: Meal;
  entries: readonly FoodEntry[];
  hideCalories: boolean;
  /** Offers what was eaten the day before, while this meal is empty. */
  sameLabel?: string;
  bright: ReadonlySet<string>;
  onAdd: () => void;
  onSame: () => void;
  onMeal: () => void;
  onEntry: (entry: FoodEntry) => void;
  onAmount: (entry: FoodEntry, quantityMilli: number) => void;
}) {
  const { colors } = useTheme().daylight;
  const name = mealNames[meal];
  const portions = portionsOf(entries);
  const total = (nutrient: 'calories' | 'protein' | 'carbs' | 'fiber') =>
    totalLabel(totalOf(portions, nutrient));
  const line = entries.length
    ? `${minuteLabel(entries[0]!.eaten_minute)} · ${hideCalories ? '' : `${total('calories')} kcal · `}P ${total('protein')} · C ${total('carbs')} · Fiber\u00a0${total('fiber')}\u00a0g`
    : 'Nothing yet';
  const heading = (
    <>
      <DayText variant="rowTitle" accessibilityRole="header">
        {name}
      </DayText>
      <DayText variant="support" color="textSecondary" style={{ lineHeight: 17 }}>
        {line}
      </DayText>
    </>
  );
  return (
    <GlassCard style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 }}>
        {entries.length ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${line}`}
            accessibilityHint="Shows this meal and lets you save it"
            onPress={onMeal}
            radius={14}
            outerStyle={{ flex: 1 }}
            style={{ minHeight: 46, justifyContent: 'center' }}
          >
            {heading}
          </Touch>
        ) : (
          <View style={{ flex: 1 }}>{heading}</View>
        )}
        {sameLabel && !entries.length ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={`${name}: ${sameLabel}`}
            onPress={onSame}
            radius={22}
            style={{
              minHeight: 44,
              paddingHorizontal: 12,
              justifyContent: 'center',
              backgroundColor: colors.accentSoft,
            }}
          >
            <DayText variant="link" color="accentStrong">
              {sameLabel}
            </DayText>
          </Touch>
        ) : null}
        <SmallButton label={`Add to ${name.toLowerCase()}`} onPress={onAdd} />
      </View>
      {entries.map((entry) => {
        const { portion } = entry;
        const calories = valueOf(portion, 'calories');
        const protein = valueOf(portion, 'protein');
        return (
          <FoodRow
            key={entry.id}
            picture={portion.picture}
            title={portion.name}
            lines={[
              `${amountLabel(portion)} · ${hideCalories ? '' : `${calories === null ? '?' : wholeNumber(calories)} kcal · `}P\u00a0${protein === null ? '?' : wholeNumber(protein)}\u00a0g`,
              entry.note ?? '',
            ]}
            bright={bright.has(entry.id)}
            onPress={() => onEntry(entry)}
            trailing={
              <AmountStep
                portion={portion}
                onChange={(quantityMilli) => onAmount(entry, quantityMilli)}
                onOpen={() => onEntry(entry)}
              />
            }
          />
        );
      })}
    </GlassCard>
  );
}
