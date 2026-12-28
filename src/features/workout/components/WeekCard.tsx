import { View, useWindowDimensions } from 'react-native';
import { DayText, GlassCard, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { dayNumber, isoWeekday, weekdayName, weekdayShort } from '../logic/dates';
import type { DayState, Week } from '../logic/schedule';
import { Touch } from './Touch';

const spoken: Record<DayState, string> = {
  done: 'done',
  planned: 'planned',
  missed: 'no workout logged',
  skipped: 'skipped',
  rest: 'rest day',
  before: 'before your plan',
};

/** "1 of 3 workouts this week" and seven small days. A quiet dash is never a red cross. */
export function WeekCard({
  week,
  today,
  onDay,
  onHistory,
}: {
  week: Week;
  today: string;
  onDay: (date: string) => void;
  onHistory: () => void;
}) {
  const { colors } = useTheme().daylight;
  // Seven circles also fit on the smallest phone.
  const size = useWindowDimensions().width < 360 ? 27 : 32;
  return (
    <GlassCard radius={26} style={{ padding: 18, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View
          accessible
          accessibilityLabel={`${week.done} of ${week.goal} workouts this week`}
          style={{ flex: 1, gap: 1 }}
        >
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 7 }}
          >
            <DayText variant="title" style={{ fontSize: 32, lineHeight: 37 }}>
              {week.done}
            </DayText>
            <DayText variant="heading">{`of ${week.goal} workouts`}</DayText>
          </View>
          <DayText variant="support" color="textSecondary">
            this week
          </DayText>
        </View>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="History"
          onPress={onHistory}
          radius={22}
          style={{
            minHeight: 44,
            paddingHorizontal: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceMuted,
          }}
        >
          <DayText variant="label">History</DayText>
        </Touch>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {week.days.map(({ date, state }) => {
          const now = date === today;
          const day = isoWeekday(date);
          const done = state === 'done';
          const dash = state === 'missed' || state === 'skipped';
          return (
            <Touch
              key={date}
              accessibilityRole="button"
              accessibilityLabel={`${weekdayName(day)}${now ? ', today' : ''}: ${spoken[state]}`}
              onPress={() => onDay(date)}
              radius={16}
              style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4 }}
            >
              <DayText
                variant="support"
                color={now ? 'textPrimary' : 'textSecondary'}
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                style={{ fontSize: 12.5 }}
              >
                {weekdayShort(day)}
              </DayText>
              <View
                style={{
                  padding: size < 32 ? 1 : 2,
                  borderRadius: 22,
                  borderWidth: 2,
                  borderColor: now ? colors.accent : 'transparent',
                }}
              >
                <View
                  style={{
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: state === 'planned' ? 2 : 0,
                    borderColor: colors.textSecondary,
                    backgroundColor: done
                      ? colors.success
                      : state === 'planned'
                        ? 'transparent'
                        : colors.surfaceMuted,
                  }}
                >
                  {done ? (
                    <Icon name="check" size={16} strokeWidth={3} color="surface" />
                  ) : dash ? (
                    <View
                      style={{
                        width: 10,
                        height: 2,
                        borderRadius: 1,
                        backgroundColor: colors.textSecondary,
                      }}
                    />
                  ) : (
                    <DayText
                      variant="label"
                      color={state === 'planned' ? 'textPrimary' : 'textSecondary'}
                      maxFontSizeMultiplier={1.15}
                      style={{ fontSize: 13 }}
                    >
                      {dayNumber(date)}
                    </DayText>
                  )}
                </View>
              </View>
            </Touch>
          );
        })}
      </View>
    </GlassCard>
  );
}
