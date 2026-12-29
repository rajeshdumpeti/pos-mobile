import { View, useWindowDimensions } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { amountLabel, loadLabel } from '../logic/units';
import { countOf, didWords } from '../logic/words';
import type { WeightUnit, WorkoutEntry } from '../types';
import { WIDEST_TABLE_TEXT } from './SetTable';

const planned = (entry: WorkoutEntry, unit: WeightUnit) =>
  entry.planned_set_count === 0
    ? 'Extra'
    : [
        `${entry.planned_set_count} × ${amountLabel(entry.measure, entry.target_amount)}`,
        entry.target_load_grams ? loadLabel(entry.target_load_grams, unit) : undefined,
      ]
        .filter(Boolean)
        .join('\n');

/** The plan next to what was really done. With large text the columns stand under each other. */
export function CompareTable({
  entries,
  unit,
}: {
  entries: readonly WorkoutEntry[];
  unit: WeightUnit;
}) {
  const { daylight } = useTheme();
  const wide = useWindowDimensions().fontScale <= WIDEST_TABLE_TEXT;
  const line = { height: 1, backgroundColor: daylight.layered.divider };
  return (
    <GlassCard radius={24} style={{ paddingHorizontal: 16, paddingVertical: 6 }}>
      {wide ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: 10, paddingVertical: 8 }}
        >
          {['Exercise', 'Plan', 'You did'].map((title, index) => (
            <DayText
              key={title}
              variant="support"
              color="textSecondary"
              style={{ flex: index === 0 ? 1.15 : 1 }}
            >
              {title}
            </DayText>
          ))}
        </View>
      ) : null}
      {entries.map((entry, index) => {
        const plan = planned(entry, unit);
        const { did, extra } = entry.is_skipped
          ? { did: 'Skipped', extra: undefined }
          : didWords(entry, unit);
        const instead =
          entry.replaces_exercise_name && `instead of ${entry.replaces_exercise_name}`;
        return (
          <View key={`${entry.exercise_key}-${index}`}>
            {wide || index > 0 ? <View style={line} /> : null}
            <View
              accessible
              accessibilityLabel={[
                entry.exercise_name,
                instead,
                entry.planned_set_count
                  ? `Plan: ${countOf(entry.planned_set_count, 'set')}, ${plan.replace('\n', ', ')}`
                  : 'Not in the plan',
                `You did: ${did.replace('\n', ', ')}`,
                extra,
              ]
                .filter(Boolean)
                .join('. ')}
              style={{
                flexDirection: wide ? 'row' : 'column',
                gap: wide ? 10 : 3,
                paddingVertical: 12,
              }}
            >
              <View style={wide ? { flex: 1.15 } : undefined}>
                <DayText variant="label">{entry.exercise_name}</DayText>
                {instead ? (
                  <DayText variant="support" color="textSecondary">
                    {instead}
                  </DayText>
                ) : null}
              </View>
              <DayText
                variant="support"
                color="textSecondary"
                style={wide ? { flex: 1 } : undefined}
              >
                {wide ? plan : `Plan: ${plan.replace('\n', ', ')}`}
              </DayText>
              <View style={wide ? { flex: 1 } : undefined}>
                <DayText variant="label">
                  {wide ? did : `You did: ${did.replace('\n', ', ')}`}
                </DayText>
                {extra ? (
                  <DayText variant="support" color="success">
                    {extra}
                  </DayText>
                ) : null}
              </View>
            </View>
          </View>
        );
      })}
    </GlassCard>
  );
}
