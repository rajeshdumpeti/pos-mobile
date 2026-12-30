import type { RefObject } from 'react';
import { View } from 'react-native';
import { DayText, GlassCard, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import {
  mainNutrients,
  nutrientWords,
  portionsOf,
  totalLabel,
  totalOf,
  totalSpoken,
  valueOf,
  wholeNumber,
} from '../logic/numbers';
import type { FoodEntry, FoodSettings, Nutrient } from '../types';
import { Plate } from './Plate';
import { useGrowing } from './useGrowing';

export const goalOf = (settings: FoodSettings | null | undefined, nutrient: Nutrient) =>
  settings
    ? nutrient === 'calories'
      ? settings.calorie_goal
      : nutrient === 'protein'
        ? settings.protein_goal_grams
        : nutrient === 'fiber'
          ? settings.fiber_goal_grams
          : undefined
    : undefined;

export type MainNutrient = (typeof mainNutrients)[number];
const counted = [...mainNutrients, 'calories'] as const;
const none: ReadonlySet<string> = new Set();

/** Protein, carbs and fiber as three small plates, and calories as one line. Each opens more. */
export function DayNumbers({
  entries,
  settings,
  flying = none,
  plates,
  onNutrient,
  onMore,
}: {
  entries: readonly FoodEntry[];
  settings: FoodSettings;
  /** On its way to the plates, so not counted yet. */
  flying?: ReadonlySet<string>;
  plates: Record<MainNutrient, RefObject<View | null>>;
  onNutrient: (nutrient: Nutrient) => void;
  onMore: () => void;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const grown = useGrowing(
    Object.fromEntries(
      entries.flatMap((entry) =>
        counted.map((nutrient) => [
          `${entry.id}:${nutrient}`,
          flying.has(entry.id) ? 0 : (valueOf(entry.portion, nutrient) ?? 0),
        ]),
      ),
    ),
  );
  const slices = (nutrient: Nutrient) =>
    entries.map((entry) => ({
      id: entry.id,
      picture: entry.portion.picture,
      value: grown[`${entry.id}:${nutrient}`] ?? 0,
    }));
  const portions = portionsOf(entries);
  const moving = (nutrient: Nutrient) => ({
    value: slices(nutrient).reduce((sum, slice) => sum + slice.value, 0),
    atLeast: totalOf(portions, nutrient).atLeast,
  });
  const calories = moving('calories');
  const hidden = settings.are_calories_hidden;
  return (
    <GlassCard style={{ paddingHorizontal: 10, paddingTop: 14, paddingBottom: 6 }}>
      <View style={{ flexDirection: 'row' }}>
        {mainNutrients.map((nutrient) => {
          const goal = goalOf(settings, nutrient);
          const { name } = nutrientWords[nutrient];
          return (
            <Touch
              key={nutrient}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ${totalSpoken(totalOf(portions, nutrient), nutrient)}${goal ? ` of ${goal}` : ''}`}
              accessibilityHint="Shows which foods it came from"
              onPress={() => onNutrient(nutrient)}
              radius={20}
              outerStyle={{ flex: 1 }}
              style={{ alignItems: 'center', paddingVertical: 4, gap: 2 }}
            >
              <View ref={plates[nutrient]} collapsable={false} style={{ marginBottom: 5 }}>
                <Plate slices={slices(nutrient)} goal={goal} />
              </View>
              <DayText variant="label" maxFontSizeMultiplier={1.5}>
                {name}
              </DayText>
              <DayText
                variant="support"
                color="textSecondary"
                maxFontSizeMultiplier={1.5}
                style={{ textAlign: 'center' }}
              >
                <DayText
                  variant="headline"
                  maxFontSizeMultiplier={1.5}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {totalLabel(moving(nutrient))}
                </DayText>
                {goal ? ` of ${goal} g` : ' g'}
              </DayText>
            </Touch>
          );
        })}
      </View>
      <View
        style={{
          height: 1,
          marginHorizontal: 6,
          marginTop: 8,
          backgroundColor: daylight.layered.divider,
        }}
      />
      <Touch
        accessibilityRole="button"
        accessibilityLabel={
          hidden
            ? 'Fat and more'
            : `${totalSpoken(totalOf(portions, 'calories'), 'calories')} of ${wholeNumber(settings.calorie_goal)}. Fat and more`
        }
        onPress={onMore}
        radius={18}
        style={{ minHeight: 52, paddingHorizontal: 8, paddingVertical: 9, gap: 7 }}
      >
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            columnGap: 8,
          }}
        >
          <DayText variant="support" color="textSecondary">
            {hidden ? (
              'All numbers'
            ) : (
              <>
                <DayText variant="headline" style={{ fontVariant: ['tabular-nums'] }}>
                  {totalLabel(calories)}
                </DayText>
                {` of ${wholeNumber(settings.calorie_goal)} kcal`}
              </>
            )}
          </DayText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <DayText variant="link" color="textSecondary">
              Fat and more
            </DayText>
            <Icon name="chev" size={14} strokeWidth={2.2} color="textSecondary" />
          </View>
        </View>
        {hidden ? null : (
          <View
            style={{
              height: 8,
              borderRadius: 4,
              overflow: 'hidden',
              backgroundColor: colors.track,
            }}
          >
            <View
              style={{
                height: 8,
                borderRadius: 4,
                width: `${Math.min(100, (calories.value / settings.calorie_goal) * 100)}%`,
                backgroundColor: colors.accent,
              }}
            />
          </View>
        )}
      </Touch>
    </GlassCard>
  );
}
