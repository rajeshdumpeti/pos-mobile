import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { DayPressable, DayText, GlassCard, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { friendlyTime, timeRange } from '@/features/today/presentation';
import { isoOf, type Gap } from './freeTime';
import type { PlanListRow } from './planList';
import { cardHeight, type TimelineEntry } from './timeline';

/** "1:30 to 3:00 PM", and "10:30 AM to 12:00 PM" when the halves of the day differ. */
export const gapTimes = (gap: Gap, zone: string) =>
  timeRange(isoOf(gap.startMs), isoOf(gap.endMs), zone).replace('–', ' to ');

export const gapLabel = (gap: Gap, zone: string) => `Free ${gapTimes(gap, zone)}`;

/** "Free from 1:30 to 3:00 PM. Add a task." */
export const gapSpoken = (gap: Gap, zone: string) =>
  `Free from ${gapTimes(gap, zone)}. Add a task.`;

/**
 * Plan's timed list: each task has its start time at the left and a card at the right; free
 * stretches between them are dashed "Free 1:30 to 3:00 PM" buttons. At the largest text sizes the time
 * moves above the card.
 */
export function PlanTimeline({
  entries,
  zone,
  highlightKey,
  renderTask,
  onGap,
}: {
  entries: readonly TimelineEntry[];
  zone: string;
  highlightKey?: string;
  /**
   * The task row inside its card (Plan passes its TodayRow). The card itself shows which one is
   * next, so a long task stays one card.
   */
  renderTask: (row: PlanListRow) => ReactNode;
  onGap: (gap: Gap) => void;
}) {
  const { daylight } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.4;
  return (
    <View style={{ gap: 12 }} testID="plan-timeline">
      {entries.map((entry) => {
        if (entry.kind === 'gap') {
          const { gap } = entry;
          return (
            <View
              key={`gap-${gap.startMs}`}
              style={{ flexDirection: 'row', gap: 8, paddingLeft: stacked ? 0 : 76 }}
            >
              <DayPressable
                accessibilityRole="button"
                accessibilityLabel={gapSpoken(gap, zone)}
                onPress={() => onGap(gap)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 46,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  borderRadius: 18,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: daylight.colors.textTertiary,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Icon name="plus" size={16} color="textSecondary" />
                </View>
                <DayText variant="label" color="textSecondary" style={{ fontSize: 15 }}>
                  {gapLabel(gap, zone)}
                </DayText>
              </DayPressable>
            </View>
          );
        }
        const { row, minutes } = entry;
        const highlight = row.key === highlightKey;
        const time = (
          <DayText
            variant="label"
            color={highlight ? 'accentStrong' : 'textSecondary'}
            numberOfLines={1}
            adjustsFontSizeToFit={!stacked}
            style={{ width: stacked ? undefined : 68, fontSize: 14, lineHeight: 19 }}
          >
            {friendlyTime(row.item.scheduled_start_at!, row.zone)}
          </DayText>
        );
        const card = (
          <View style={{ flex: stacked ? undefined : 1 }}>
            <GlassCard radius={22} style={{ minHeight: cardHeight(minutes) }}>
              {renderTask(row)}
            </GlassCard>
            {highlight ? (
              <View
                pointerEvents="none"
                testID="timeline-next"
                style={{
                  ...StyleSheet.absoluteFill,
                  borderRadius: 22,
                  borderWidth: 1.5,
                  borderColor: daylight.colors.accent,
                }}
              />
            ) : null}
          </View>
        );
        return stacked ? (
          <View key={row.key} testID={`timeline-task-${row.key}`} style={{ gap: 4 }}>
            {time}
            {card}
          </View>
        ) : (
          <View
            key={row.key}
            testID={`timeline-task-${row.key}`}
            style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}
          >
            <View style={{ paddingTop: 12 }}>{time}</View>
            {card}
          </View>
        );
      })}
    </View>
  );
}
