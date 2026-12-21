import { useEffect, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { DayPressable, DayText, RoundButton } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
export type WallSelection = { date: string; clock: string };
export function CompatiblePicker({
  mode,
  selection,
  onChange,
  onValidityChange,
}: {
  mode: 'date' | 'time';
  selection: WallSelection;
  onChange: (value: WallSelection) => void;
  onValidityChange?: (valid: boolean) => void;
}) {
  const { daylight } = useTheme();
  const { colors, radii, sizes } = daylight;
  const initialHour = Number(selection.clock.slice(0, 2));
  const [hourText, setHourText] = useState(String(initialHour % 12 || 12).padStart(2, '0'));
  const [minuteText, setMinuteText] = useState(selection.clock.slice(3, 5));
  const [period, setPeriod] = useState(initialHour >= 12 ? 'PM' : 'AM');
  const valid =
    /^\d{1,2}$/.test(hourText) &&
    Number(hourText) >= 1 &&
    Number(hourText) <= 12 &&
    /^\d{1,2}$/.test(minuteText) &&
    Number(minuteText) <= 59;
  useEffect(() => {
    onValidityChange?.(mode === 'date' || valid);
  }, [mode, valid, onValidityChange]);
  const [month, setMonth] = useState(selection.date.slice(0, 7));
  const option = (
    label: string,
    selected: boolean,
    onPress: () => void,
    accessibilityLabel = label,
  ) => (
    <DayPressable
      key={accessibilityLabel}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: sizes.minTouchTarget,
        minWidth: sizes.minTouchTarget,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radii.chip,
        backgroundColor: selected ? colors.ink : 'transparent',
        opacity: pressed ? 0.7 : 1,
        padding: 8,
      })}
    >
      <DayText variant="label" color={selected ? 'onInk' : 'textPrimary'}>
        {label}
      </DayText>
    </DayPressable>
  );
  if (mode === 'date') {
    const first = new Date(`${month}-01T12:00:00Z`),
      days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const move = (delta: number) => {
      const next = new Date(first);
      next.setUTCMonth(next.getUTCMonth() + delta);
      setMonth(next.toISOString().slice(0, 7));
    };
    const monthLabel = new Intl.DateTimeFormat(undefined, {
      timeZone: 'UTC',
      month: 'long',
      year: 'numeric',
    }).format(first);
    const cells = Array.from(
      { length: Math.ceil((first.getUTCDay() + days) / 7) * 7 },
      (_, index) => index - first.getUTCDay() + 1,
    );
    return (
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <RoundButton icon="back" accessibilityLabel="Previous month" onPress={() => move(-1)} />
          <DayText
            variant="heading"
            accessibilityRole="header"
            style={{ flex: 1, textAlign: 'center' }}
          >
            {monthLabel}
          </DayText>
          <RoundButton icon="chev" accessibilityLabel="Next month" onPress={() => move(1)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <DayText
              key={day}
              variant="caption"
              color="textTertiary"
              style={{ width: '14.2857%', textAlign: 'center' }}
            >
              {day}
            </DayText>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((day, index) => {
            const date = `${month}-${String(day).padStart(2, '0')}`;
            return (
              <View key={`${month}-${index}`} style={{ width: '14.2857%', padding: 1 }}>
                {day > 0 && day <= days ? (
                  option(
                    String(day),
                    selection.date === date,
                    () => onChange({ ...selection, date }),
                    new Intl.DateTimeFormat(undefined, {
                      timeZone: 'UTC',
                      dateStyle: 'full',
                    }).format(new Date(`${date}T12:00:00Z`)),
                  )
                ) : (
                  <View style={{ minHeight: sizes.minTouchTarget }} />
                )}
              </View>
            );
          })}
        </View>
      </View>
    );
  }
  const update = (hours: string, minutes: string, nextPeriod: string) => {
    if (
      /^\d{1,2}$/.test(hours) &&
      Number(hours) >= 1 &&
      Number(hours) <= 12 &&
      /^\d{1,2}$/.test(minutes) &&
      Number(minutes) <= 59
    )
      onChange({
        ...selection,
        clock: `${String((Number(hours) % 12) + (nextPeriod === 'PM' ? 12 : 0)).padStart(2, '0')}:${minutes.padStart(2, '0')}`,
      });
  };
  const field = (name: 'Hour' | 'Minute', value: string) => (
    <View style={{ flex: 1, gap: 8 }}>
      <DayText variant="label" color="textSecondary" style={{ textAlign: 'center' }}>
        {name}
      </DayText>
      <TextInput
        accessibilityLabel={name}
        value={value}
        keyboardAppearance={daylight.mode}
        keyboardType="number-pad"
        showSoftInputOnFocus
        selectTextOnFocus
        maxLength={2}
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
        onChangeText={(text) => {
          const digits = text.replace(/[^0-9]/g, '');
          if (name === 'Hour') {
            setHourText(digits);
            update(digits, minuteText, period);
          } else {
            setMinuteText(digits);
            update(hourText, digits, period);
          }
        }}
        onBlur={() => {
          if (value) {
            if (name === 'Hour') setHourText(value.padStart(2, '0'));
            else setMinuteText(value.padStart(2, '0'));
          }
        }}
        style={{
          minHeight: 88,
          borderRadius: radii.field,
          backgroundColor: colors.surfaceMuted,
          color: colors.textPrimary,
          fontSize: 44,
          fontWeight: '600',
          textAlign: 'center',
          padding: 12,
          fontVariant: ['tabular-nums'],
        }}
      />
    </View>
  );
  return (
    <View style={{ gap: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {field('Hour', hourText)}
        <DayText variant="heading" style={{ paddingTop: 24 }}>
          :
        </DayText>
        {field('Minute', minuteText)}
      </View>
      <View
        style={{
          flexDirection: 'row',
          padding: 4,
          gap: 4,
          borderRadius: radii.chip,
          backgroundColor: colors.surfaceMuted,
        }}
      >
        {['AM', 'PM'].map((value) => (
          <View key={value} style={{ flex: 1 }}>
            {option(value, period === value, () => {
              setPeriod(value);
              update(hourText, minuteText, value);
            })}
          </View>
        ))}
      </View>
      <DayText color="textSecondary" style={{ textAlign: 'center' }}>
        Tap the hour or minute to edit.
      </DayText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['00', '15', '30', '45'].map((value) => (
          <View key={value} style={{ flex: 1 }}>
            {option(
              `:${value}`,
              minuteText === value,
              () => {
                setMinuteText(value);
                update(hourText, value, period);
              },
              `Set minutes to ${value}`,
            )}
          </View>
        ))}
      </View>
      {!valid && (
        <DayText color="danger" accessibilityRole="alert">
          Enter an hour from 1 to 12 and minutes from 00 to 59.
        </DayText>
      )}
    </View>
  );
}
