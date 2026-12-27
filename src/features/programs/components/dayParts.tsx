import { View } from 'react-native';
import {
  CompletionCircle,
  DayPressable,
  DayText,
  GlassCard,
  Icon,
  type DaylightColorToken,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { weekdayName } from '../logic/format';
import type { WeekDay } from '../types';

/** A habit still to do today. The circle marks it done. */
export function HabitRow({
  name,
  line,
  next,
  pending,
  onDone,
}: {
  name: string;
  line: string;
  next: boolean;
  pending: boolean;
  onDone?: () => void;
}) {
  const row = (
    <View
      style={{
        minHeight: 66,
        paddingVertical: 8,
        paddingLeft: 12,
        paddingRight: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <CompletionCircle
        done={false}
        priority={next}
        pending={pending}
        onToggle={onDone}
        accessibilityLabel={`Complete ${name}`}
      />
      <View accessible style={{ flex: 1, gap: 2 }}>
        <DayText variant="rowTitle">{name}</DayText>
        <DayText
          variant="label"
          color={next ? 'accentStrong' : 'textSecondary'}
          style={{ fontSize: 14, lineHeight: 19 }}
        >
          {line}
        </DayText>
      </View>
      {next ? <Tag text="NEXT" /> : null}
    </View>
  );
  return next ? (
    <GlassCard variant="raised" radius={19}>
      {row}
    </GlassCard>
  ) : (
    row
  );
}

function Tag({ text }: { text: string }) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        minHeight: 28,
        paddingHorizontal: 12,
        borderRadius: 14,
        justifyContent: 'center',
        backgroundColor: daylight.colors.accentSoft,
      }}
    >
      <DayText variant="tag" color="accentStrong" style={{ fontSize: 12, lineHeight: 15 }}>
        {text}
      </DayText>
    </View>
  );
}

/** A finished or resting habit in the opened green card. */
export function DoneRow({
  name,
  note,
  onUndo,
}: {
  name: string;
  note?: string;
  onUndo?: () => void;
}) {
  return (
    <View
      style={{
        minHeight: 48,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <Icon name="checkCircle" size={22} color="success" />
      <DayText variant="label" style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
        {name}
      </DayText>
      {note ? (
        <DayText variant="support" color="textSecondary">
          {note}
        </DayText>
      ) : null}
      {onUndo ? (
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={`Undo ${name}`}
          onPress={onUndo}
          style={({ pressed }) => ({
            minHeight: 44,
            minWidth: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <DayText variant="link" color="accentStrong">
            Undo
          </DayText>
        </DayPressable>
      ) : null}
    </View>
  );
}

const words: Record<WeekDay['state'], string> = {
  logged: '',
  missed: 'not logged',
  today: 'today, nothing logged yet',
  upcoming: 'still to come',
  paused: 'paused',
  ended: 'after the program ended',
};

/** Seven small day scores, spoken as one sentence. */
export function WeekStrip({ days, today }: { days: readonly WeekDay[]; today: string }) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const label = days
    .map(
      (day) =>
        `${weekdayName(day.local_date, 'long')} ${day.score === null ? words[day.state] : `${day.score} points`}`,
    )
    .join(', ');
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row' }}>
      {days.map((day) => {
        const isToday = day.local_date === today;
        const good = day.score !== null && day.score >= 7;
        const text: DaylightColorToken = isToday
          ? 'accentStrong'
          : good
            ? 'success'
            : 'textSecondary';
        return (
          <View key={day.local_date} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.4}>
              {weekdayName(day.local_date)}
            </DayText>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: isToday ? 2 : 0,
                borderColor: colors.accent,
                backgroundColor: isToday
                  ? colors.accentSoft
                  : good
                    ? colors.successSoft
                    : colors.surfaceMuted,
              }}
            >
              {day.state === 'paused' ? (
                <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.4}>
                  II
                </DayText>
              ) : (
                <DayText variant="buttonCompact" color={text} maxFontSizeMultiplier={1.4}>
                  {day.score ?? '–'}
                </DayText>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
