import { useState } from 'react';
import { View } from 'react-native';
import {
  DayText,
  GlassCard,
  SegmentedControl,
  type DaylightColorToken,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { isoWeekday, longDate, weekdayName } from '@/features/workout/logic/dates';
import { nutrientWords, totalLabel, type Total } from '../logic/numbers';
import { averageLine, knownTotals } from '../logic/week';
import type { FoodEntry, FoodSettings, Nutrient } from '../types';
import { goalOf } from './DayNumbers';

const HEIGHT = 92;
const tint: Record<Nutrient, DaylightColorToken> = {
  calories: 'accent',
  protein: 'success',
  carbs: 'accentStrong',
  fat: 'textSecondary',
  fiber: 'dusk',
};
const said = (total: Total | undefined, unit: string) =>
  total ? `${totalLabel(total)} ${unit}` : 'nothing logged, so unknown';

/** Seven bars. A day without food is a question mark, never a zero. */
export function Bars({
  days,
  entries,
  nutrient,
  goal,
  today = days.at(-1)!,
}: {
  /** Oldest first. */
  days: readonly string[];
  /** The last day, when nothing else is said. Later days are still to come. */
  today?: string;
  entries: readonly FoodEntry[];
  nutrient: Nutrient;
  goal?: number;
}) {
  const { colors } = useTheme().daylight;
  const [open, setOpen] = useState<string>();
  const totals = knownTotals(days, entries, nutrient);
  const { unit } = nutrientWords[nutrient];
  const top = Math.max(goal ?? 0, ...totals.map((total) => total?.value ?? 0), 1) * 1.05;
  const chosen = open ? days.indexOf(open) : -1;
  return (
    <View style={{ gap: 12 }}>
      <View>
        {goal ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: HEIGHT - (goal / top) * HEIGHT,
              borderTopWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: colors.fieldBorder,
            }}
          />
        ) : null}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {days.map((date, index) => {
            const total = totals[index];
            const last = date === today;
            if (date > today)
              return (
                <View
                  key={date}
                  accessible
                  accessibilityLabel={`${longDate(date)}: still to come`}
                  style={{ flex: 1, alignItems: 'center', gap: 5 }}
                >
                  <View style={{ height: HEIGHT, justifyContent: 'flex-end' }}>
                    <View
                      style={{
                        width: 24,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: colors.track,
                      }}
                    />
                  </View>
                  <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.4}>
                    {weekdayName(isoWeekday(date)).charAt(0)}
                  </DayText>
                </View>
              );
            return (
              <Touch
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${longDate(date)}: ${said(total, unit)}`}
                onPress={() => setOpen(open === date ? undefined : date)}
                radius={10}
                outerStyle={{ flex: 1 }}
                style={{ alignItems: 'center', gap: 5 }}
              >
                <View style={{ height: HEIGHT, justifyContent: 'flex-end' }}>
                  {total ? (
                    <View
                      style={{
                        width: 24,
                        height: Math.max(4, (total.value / top) * HEIGHT),
                        borderRadius: 7,
                        backgroundColor: colors[tint[nutrient]],
                        opacity: last || chosen === index ? 1 : 0.5,
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 24,
                        height: 42,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 7,
                        borderWidth: 1.5,
                        borderStyle: 'dashed',
                        borderColor: colors.fieldBorder,
                      }}
                    >
                      <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.2}>
                        ?
                      </DayText>
                    </View>
                  )}
                </View>
                <DayText
                  variant="caption"
                  color={last ? 'textPrimary' : 'textSecondary'}
                  maxFontSizeMultiplier={1.4}
                >
                  {weekdayName(isoWeekday(date)).charAt(0)}
                </DayText>
              </Touch>
            );
          })}
        </View>
      </View>
      <DayText variant="support" color="textSecondary" accessibilityLiveRegion="polite">
        {chosen >= 0
          ? `${weekdayName(isoWeekday(days[chosen]!))}: ${said(totals[chosen], unit)}`
          : averageLine(
              totals.filter((_, index) => days[index]! < today),
              unit,
              days.includes(today),
            )}
      </DayText>
    </View>
  );
}

export function WeekChart({
  days,
  entries,
  settings,
  title = 'Last 7 days',
  today,
}: {
  days: readonly string[];
  title?: string;
  today?: string;
  entries: readonly FoodEntry[];
  settings: FoodSettings;
}) {
  const [nutrient, setNutrient] = useState<Nutrient>('protein');
  const choices = (['protein', 'carbs', 'fiber', 'calories'] as const).filter(
    (one) => one !== 'calories' || !settings.are_calories_hidden,
  );
  const shown = choices.find((one) => one === nutrient) ?? 'protein';
  return (
    <GlassCard style={{ padding: 16, gap: 14 }}>
      <DayText variant="rowTitle" accessibilityRole="header">
        {title}
      </DayText>
      <SegmentedControl
        options={choices.map((key) => ({ key, label: nutrientWords[key].name }))}
        selectedKey={shown}
        onSelect={setNutrient}
      />
      <Bars
        key={shown}
        days={days}
        today={today}
        entries={entries}
        nutrient={shown}
        goal={goalOf(settings, shown)}
      />
    </GlassCard>
  );
}
