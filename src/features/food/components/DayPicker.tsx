import { View } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { dayNumber, isoWeekday, longDate, weekdayShort } from '@/features/workout/logic/dates';

/** The last seven days. A dot means that something is logged. */
export function DayPicker({
  days,
  selected,
  known,
  onSelect,
}: {
  days: readonly string[];
  selected: string;
  known: ReadonlySet<string>;
  onSelect: (date: string) => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <GlassCard style={{ flexDirection: 'row', gap: 2, padding: 6 }}>
      {days.map((date) => {
        const on = date === selected;
        return (
          <Touch
            key={date}
            accessibilityRole="button"
            accessibilityLabel={`${longDate(date)}${known.has(date) ? '' : ', nothing logged'}`}
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(date)}
            radius={20}
            outerStyle={{ flex: 1 }}
            style={{
              minHeight: 58,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              backgroundColor: on ? colors.ink : 'transparent',
            }}
          >
            <DayText
              variant="caption"
              color={on ? 'onInk' : 'textSecondary'}
              maxFontSizeMultiplier={1.2}
            >
              {weekdayShort(isoWeekday(date))}
            </DayText>
            <DayText
              variant="label"
              color={on ? 'onInk' : 'textPrimary'}
              maxFontSizeMultiplier={1.3}
            >
              {dayNumber(date)}
            </DayText>
            <View
              style={{
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: known.has(date)
                  ? on
                    ? colors.accent
                    : colors.success
                  : 'transparent',
              }}
            />
          </Touch>
        );
      })}
    </GlassCard>
  );
}
