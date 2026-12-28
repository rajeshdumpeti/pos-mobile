import { DayText, GlassCard } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { WEEKDAYS, weekdayName, weekdayShort } from '../logic/dates';
import { Touch } from './Touch';

export function WeekdayPicker({
  selected,
  onToggle,
}: {
  selected: readonly number[];
  onToggle: (weekday: number) => void;
}) {
  const { colors } = useTheme().daylight;
  return (
    <GlassCard radius={24} style={{ padding: 14, flexDirection: 'row', gap: 6 }}>
      {WEEKDAYS.map((day) => {
        const on = selected.includes(day);
        return (
          <Touch
            key={day}
            accessibilityRole="checkbox"
            accessibilityLabel={weekdayName(day)}
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(day)}
            radius={15}
            glow={on ? 'light' : 'dark'}
            outerStyle={{ flex: 1 }}
            style={{
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? colors.ink : colors.surfaceMuted,
            }}
          >
            <DayText
              variant="label"
              color={on ? 'onInk' : 'textSecondary'}
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              style={{ fontSize: 13 }}
            >
              {weekdayShort(day)}
            </DayText>
          </Touch>
        );
      })}
    </GlassCard>
  );
}
