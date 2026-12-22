import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Keyboard, View, findNodeHandle } from 'react-native';
import {
  Button,
  DayPressable,
  DayText,
  GlassCard,
  Icon,
  SwitchRow,
} from '@/design-system/daylight';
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
  header,
  footer,
}: {
  draft: PlanDraft;
  disabled: boolean;
  errors: DraftErrors;
  onChange: (patch: Partial<PlanDraft>) => void;
  /** Opens a picker from outside (for example a voice clarification). A new nonce reopens it. */
  openRequest?: { field: 'date' | 'start'; nonce: number };
  /** Called after a picker is confirmed, even when the chosen value did not change. */
  onPicked?: (field: 'date' | 'start' | 'end' | 'endDate') => void;
  /** Rows drawn at the top of the same card, above Date (the Voice card's Title). */
  header?: ReactNode;
  /** Rows drawn at the bottom of the same card, under Ends (the Voice card's Priority). */
  footer?: ReactNode;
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
  const row = (name: Field, label: string, value: string) => (
    <DayPressable
      ref={(node: View | null) => {
        rows.current[name] = node;
      }}
      key={name}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint={
        name === 'date' || name === 'endDate' ? 'Opens the calendar' : 'Opens the time picker'
      }
      accessibilityState={{ disabled }}
      disabled={disabled || !validZone}
      onPress={() => {
        Keyboard.dismiss();
        origin.current = rows.current[name] ?? null;
        setField(name);
      }}
      style={({ pressed }) => ({
        minHeight: 57,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        opacity: pressed ? 0.7 : disabled ? 0.55 : 1,
      })}
    >
      <DayText variant="label" style={{ fontSize: 16, lineHeight: 21, flexShrink: 1 }}>
        {label}
      </DayText>
      <View
        testID={`${name}-pill`}
        style={{
          minHeight: 44,
          maxWidth: '62%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingLeft: 16,
          paddingRight: 12,
          borderRadius: 22,
          backgroundColor: theme.daylight.colors.surfaceMuted,
        }}
      >
        <DayText
          variant="label"
          style={{ fontSize: 15, lineHeight: 20, textAlign: 'right', flexShrink: 1 }}
        >
          {value}
        </DayText>
        <Icon name="chev" size={14} color="textSecondary" />
      </View>
    </DayPressable>
  );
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
  const alertLine = errors.date ?? errors.start ?? errors.end ?? notice;
  const dateRow = row(
    'date',
    'Date',
    validZone ? friendlyDate(draft.date, draft.timezone) : 'Choose a date',
  );
  const scheduleToggle = (
    <SwitchRow
      label="Set a time"
      value={draft.scheduled}
      disabled={disabled}
      onChange={(value) =>
        onChange({ scheduled: value, ...(!value ? { start: '', end: '' } : {}) })
      }
    />
  );
  const startRow = row(
    'start',
    'Starts',
    draft.start ? friendlyTime(draft.start, draft.timezone) : 'No time selected',
  );
  const endRow = row(
    'end',
    'Ends',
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
  const divider = <View style={{ height: 1, backgroundColor: theme.daylight.layered.divider }} />;
  return (
    <View style={{ gap: 12 }}>
      <GlassCard radius={24} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {header ? (
          <>
            {header}
            {divider}
          </>
        ) : null}
        {dateRow}
        {divider}
        {scheduleToggle}
        {draft.scheduled && (
          <>
            {divider}
            {startRow}
            {divider}
            {endRow}
            {endDateRow ? (
              <>
                {divider}
                {endDateRow}
              </>
            ) : null}
            {removeEnd}
          </>
        )}
        {messages}
        {footer ? (
          <>
            {divider}
            {footer}
          </>
        ) : null}
      </GlassCard>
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
