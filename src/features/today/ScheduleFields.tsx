import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Keyboard, View, findNodeHandle } from 'react-native';
import { Button, CheckRow, DayPressable, DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { NativePicker } from './NativePicker';
import {
  friendlyDate,
  friendlyTime,
  friendlyZone,
  pickerDate,
  wallClock,
  wallTimeCandidates,
} from './presentation';
import { localDate, resolveTimeZone } from './time';
import type { PlanDraft, DraftErrors } from './draft';
type Field = 'date' | 'start' | 'end' | 'endDate';
export function ScheduleFields({
  draft,
  disabled,
  errors,
  onChange,
  openRequest,
  onPicked,
  layout = 'rows',
  trailingChip,
}: {
  draft: PlanDraft;
  disabled: boolean;
  errors: DraftErrors;
  onChange: (patch: Partial<PlanDraft>) => void;
  /** Opens a picker from outside (for example a voice clarification). A new nonce reopens it. */
  openRequest?: { field: 'date' | 'start'; nonce: number };
  /** Called after a picker is confirmed, even when the chosen value did not change. */
  onPicked?: (field: 'date' | 'start' | 'end' | 'endDate') => void;
  /** "rows" is the form's list; "chips" is the compact pill layout of the Voice review card. */
  layout?: 'rows' | 'chips';
  /** Chips layout only: another chip that joins the wrapping row (the Voice card's Priority). */
  trailingChip?: ReactNode;
}) {
  const theme = useTheme(),
    [field, setField] = useState<Field>(),
    [choices, setChoices] = useState<{ field: 'start' | 'end'; values: string[] }>(),
    [notice, setNotice] = useState(''),
    origin = useRef<View>(null),
    rows = useRef<Partial<Record<Field, View | null>>>({}),
    focusFrame = useRef<number>(undefined);
  const lastRequest = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (openRequest && openRequest.nonce !== lastRequest.current) {
      lastRequest.current = openRequest.nonce;
      setField(openRequest.field);
    }
  }, [openRequest]);
  useEffect(
    () => () => {
      if (focusFrame.current !== undefined) cancelAnimationFrame(focusFrame.current);
      origin.current = null;
    },
    [],
  );
  const validZone = Boolean(draft.timezone),
    endDate = draft.end ? localDate(new Date(draft.end), draft.timezone) : draft.date;
  const close = () => {
    setField(undefined);
    focusFrame.current = requestAnimationFrame(() => {
      const node = findNodeHandle(origin.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    });
  };
  const choose = (name: 'start' | 'end', date: string, clock: string) => {
    const values = wallTimeCandidates(date, clock, draft.timezone);
    setNotice('');
    setChoices(undefined);
    if (values.length === 0) {
      setNotice('That time does not exist on this date. Choose another time.');
      onChange({ [name]: '' });
    } else if (values.length > 1) {
      onChange({ [name]: '' });
      setChoices({ field: name, values });
    } else onChange({ [name]: values[0] });
  };
  const row = (name: Field, label: string, value: string) => {
    const press = () => {
      Keyboard.dismiss();
      origin.current = rows.current[name] ?? null;
      setField(name);
    };
    const hint =
      name === 'date' || name === 'endDate' ? 'Opens the calendar' : 'Opens the time picker';
    const ref = (node: View | null) => {
      rows.current[name] = node;
    };
    if (layout === 'chips')
      return (
        <DayPressable
          ref={ref}
          key={name}
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${value}`}
          accessibilityHint={hint}
          accessibilityState={{ disabled }}
          disabled={disabled || !validZone}
          onPress={press}
          hitSlop={{ top: 4, bottom: 4 }}
          style={({ pressed }) => ({
            minHeight: 36,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: theme.daylight.colors.border,
            backgroundColor: theme.daylight.colors.surface,
            opacity: pressed ? 0.7 : disabled ? 0.55 : 1,
          })}
        >
          <Icon
            name={name === 'date' || name === 'endDate' ? 'cal' : 'clock'}
            size={16}
            color="textSecondary"
          />
          <DayText variant="label">{value}</DayText>
        </DayPressable>
      );
    return (
      <DayPressable
        ref={ref}
        key={name}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityHint={hint}
        accessibilityState={{ disabled }}
        disabled={disabled || !validZone}
        onPress={press}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 56,
          paddingVertical: 8,
          opacity: pressed ? 0.7 : disabled ? 0.55 : 1,
        })}
      >
        <Icon
          name={name === 'date' || name === 'endDate' ? 'cal' : 'clock'}
          size={20}
          color="textSecondary"
        />
        <View style={{ flex: 1, gap: 2 }}>
          <DayText variant="caption" color="textSecondary">
            {label}
          </DayText>
          <DayText variant="label">{value}</DayText>
          {name === 'date' && (
            <DayText variant="caption" color="accentStrong">
              Choose date
            </DayText>
          )}
        </View>
        <Icon name="chev" size={18} color="textTertiary" />
      </DayPressable>
    );
  };
  const pickerValue =
    field === 'start' && draft.start
      ? new Date(draft.start)
      : field === 'end' && draft.end
        ? new Date(draft.end)
        : pickerDate(field === 'endDate' ? endDate : draft.date, draft.timezone);
  const confirmSelection = (value: { date: string; clock: string }) => {
    if (field === 'date') {
      if (value.date !== draft.date) {
        onChange({ date: value.date, start: '', end: '' });
        if (draft.scheduled) setNotice('Choose times for your new date.');
      }
    } else if (field === 'endDate' && draft.end)
      choose('end', value.date, wallClock(new Date(draft.end), draft.timezone));
    else if (field === 'start' || field === 'end')
      choose(field, field === 'end' ? endDate : draft.date, value.clock);
    if (field) onPicked?.(field);
  };
  const chips = layout === 'chips';
  const alertLine = errors.date ?? errors.start ?? errors.end ?? notice;
  const dateRow = row(
    'date',
    'Date',
    validZone ? friendlyDate(draft.date, draft.timezone) : 'Choose a date',
  );
  const scheduleToggle = chips ? (
    <ScheduleSwitch
      label="Schedule a time"
      checked={draft.scheduled}
      disabled={disabled}
      onChange={(value) =>
        onChange({ scheduled: value, ...(!value ? { start: '', end: '' } : {}) })
      }
    />
  ) : (
    <CheckRow
      label="Schedule a time"
      checked={draft.scheduled}
      disabled={disabled}
      onChange={(value) =>
        onChange({ scheduled: value, ...(!value ? { start: '', end: '' } : {}) })
      }
    />
  );
  const startRow = row(
    'start',
    'Start time',
    draft.start ? friendlyTime(draft.start, draft.timezone) : 'No time selected',
  );
  const endRow = row(
    'end',
    'End time (optional)',
    draft.end ? friendlyTime(draft.end, draft.timezone) : 'No end time',
  );
  const endDateRow = draft.end
    ? row('endDate', 'End date', friendlyDate(endDate, draft.timezone))
    : null;
  const removeEnd = draft.end ? (
    <Button
      label="Remove end time"
      variant="text"
      disabled={disabled}
      onPress={() => onChange({ end: '' })}
    />
  ) : null;
  const messages = (
    <>
      {alertLine ? (
        <DayText accessibilityRole="alert" color="danger">
          {alertLine}
        </DayText>
      ) : null}
      {choices && (
        <View style={{ gap: 8 }}>
          <DayText accessibilityRole="alert">
            This time occurs twice. Choose which one you mean.
          </DayText>
          {choices.values.map((value, index) => (
            <Button
              key={value}
              variant="secondary"
              size="compact"
              label={`${index === 0 ? 'Earlier' : 'Later'} ${friendlyTime(value, draft.timezone)} · ${new Intl.DateTimeFormat(undefined, { timeZone: draft.timezone, timeZoneName: 'short' }).formatToParts(new Date(value)).find((p) => p.type === 'timeZoneName')?.value}`}
              onPress={() => {
                onChange({ [choices.field]: value });
                setChoices(undefined);
              }}
            />
          ))}
        </View>
      )}
    </>
  );
  const body = chips ? (
    <>
      {scheduleToggle}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {dateRow}
        {draft.scheduled ? startRow : null}
        {draft.scheduled ? endRow : null}
        {draft.scheduled ? endDateRow : null}
        {trailingChip}
      </View>
      {draft.scheduled ? removeEnd : null}
      {messages}
    </>
  ) : (
    <>
      {dateRow}
      {scheduleToggle}
      {draft.scheduled && (
        <>
          <View style={{ height: 1, backgroundColor: theme.daylight.colors.border }} />
          {startRow}
          {endRow}
          {endDateRow}
          {removeEnd}
        </>
      )}
      {messages}
    </>
  );
  return (
    <View style={{ gap: 12 }}>
      <DayText variant="heading" accessibilityRole="header">
        When
      </DayText>
      {chips ? (
        <View style={{ gap: 8, alignItems: 'stretch' }}>{body}</View>
      ) : (
        <View
          style={{
            gap: 4,
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderRadius: theme.daylight.radii.card,
            borderWidth: 1,
            borderColor: theme.daylight.colors.border,
            backgroundColor: theme.daylight.colors.surface,
          }}
        >
          {body}
        </View>
      )}
      {draft.scheduled && validZone && draft.timezone !== resolveTimeZone() && (
        <DayText variant="caption" color="textTertiary">
          Times are in {friendlyZone(draft.timezone)}.
        </DayText>
      )}
      {field && validZone && (
        <NativePicker
          label={field === 'date' || field === 'endDate' ? 'Choose date' : 'Choose time'}
          zone={draft.timezone}
          mode={field === 'date' || field === 'endDate' ? 'date' : 'time'}
          value={pickerValue}
          onClose={close}
          onConfirm={(value) =>
            confirmSelection({
              date: localDate(value, draft.timezone),
              clock: wallClock(value, draft.timezone),
            })
          }
          onConfirmWall={confirmSelection}
        />
      )}
    </View>
  );
}

/**
 * A switch-style row for the compact layout. It is still a checkbox to VoiceOver (same role, label
 * and state), so what is spoken does not change; only the drawing is a switch.
 */
function ScheduleSwitch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  return (
    <DayPressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={{
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <DayText variant="label" style={{ flexShrink: 1 }}>
        {label}
      </DayText>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="schedule-switch-track"
        style={{
          width: 48,
          height: 28,
          borderRadius: 14,
          padding: 3,
          justifyContent: 'center',
          alignItems: checked ? 'flex-end' : 'flex-start',
          backgroundColor: checked ? colors.ink : colors.surfaceMuted,
          borderWidth: 1,
          borderColor: checked ? colors.ink : colors.circleRing,
        }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: checked ? colors.onInk : colors.circleRing,
          }}
        />
      </View>
    </DayPressable>
  );
}
