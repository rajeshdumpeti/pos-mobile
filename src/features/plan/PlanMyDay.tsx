import { useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Banner, BottomSheet, Button, DayPressable, DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { mapPlanningFailure } from '@/features/today/failure';
import { NativePicker } from '@/features/today/NativePicker';
import { planningKeys, usePlanning } from '@/features/today/PlanningProvider';
import { friendlyTime, pickerDate, wallTimeCandidates } from '@/features/today/presentation';
import { timestampInZone } from '@/features/today/time';
import { isoOf } from './freeTime';
import { overlapsWith, type Held, type Suggestion } from './daySuggestions';
import type { PlanDayItem } from './validation';

/** The words of the card: "2 tasks have no time" and how well they fit. */
export function planMyDayCopy(count: number, fits: number) {
  return {
    headline: count === 1 ? '1 task has no time' : `${count} tasks have no time`,
    line:
      fits >= count
        ? count === 1
          ? 'I found room for it.'
          : count === 2
            ? 'I found room for both.'
            : 'I found room for all of them.'
        : `${fits} of ${count} fits this day.`,
  };
}

/** The dark card that stands in for Plan's insight card while some tasks have no time and some fit. */
export function PlanMyDayCard({
  count,
  fits,
  onPress,
}: {
  count: number;
  fits: number;
  onPress: () => void;
}) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  const copy = planMyDayCopy(count, fits);
  return (
    <View
      testID="plan-my-day-card"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 16,
        paddingHorizontal: 20,
        borderRadius: daylight.radii.coach,
        backgroundColor: colors.coach,
        ...daylight.layered.shadows.coach,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <DayText variant="heading" color="coachText" style={{ fontSize: 20, lineHeight: 25 }}>
          {copy.headline}
        </DayText>
        <DayText variant="body" color="coachTextSecondary" style={{ fontSize: 15 }}>
          {copy.line}
        </DayText>
      </View>
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel="Plan my day"
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: Math.max(sizes.compactButton, 44),
          paddingHorizontal: 18,
          borderRadius: daylight.radii.compactButton,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.accent,
          opacity: pressed ? 0.86 : 1,
        })}
      >
        <DayText variant="buttonCompact" color="onAccent">
          Plan my day
        </DayText>
      </DayPressable>
    </View>
  );
}

type RowState = { ticked: boolean; startMs: number };

/**
 * The Plan my day sheet: one row per task with a tick and a time (tap the time to change it).
 * Nothing is saved until Add. Each task is saved on its own with its expected_version and only
 * its start time, never an invented end. If some fail, the ones that worked are kept and never
 * sent again, and the rest stay with "Try again".
 */
export function PlanMyDaySheet({
  visible,
  onClose,
  zone,
  tasks,
  suggestions,
  held,
  now,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  zone: string;
  /** The incomplete tasks with no time, in list order, as they are now. */
  tasks: readonly PlanDayItem[];
  /** The current suggestions (they change as time passes). */
  suggestions: readonly Suggestion[];
  /** The tasks that already hold time on this day, for the overlap note. */
  held: readonly Held[];
  now: () => Date;
  /** Something was saved (or failed): refresh the date. */
  onSaved: () => void;
}) {
  const { daylight } = useTheme();
  const planning = usePlanning();
  const client = useQueryClient();
  const connectivity = useAuthenticationConnectivity();
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [result, setResult] = useState<string>();
  const [picking, setPicking] = useState<string>();
  const busy = useRef(false);

  const initial = useMemo(
    () => new Map(suggestions.map((suggestion) => [suggestion.id, suggestion.startMs])),
    [suggestions],
  );
  const open = tasks.filter((task) => !done.has(task.id));
  const state = (id: string): RowState | undefined =>
    rows[id] ?? (initial.has(id) ? { ticked: true, startMs: initial.get(id)! } : undefined);
  const ticked = open.filter((task) => state(task.id)?.ticked);
  const overlapNote = (id: string) => {
    const mine = state(id);
    if (!mine) return undefined;
    const others: Held[] = [
      ...held,
      ...open.flatMap((task) => {
        const other = state(task.id);
        return task.id !== id && other?.ticked
          ? [
              {
                title: task.title,
                scheduled_start_at: isoOf(other.startMs),
                scheduled_end_at: null,
              },
            ]
          : [];
      }),
    ];
    const title = overlapsWith(mine.startMs, others);
    return title ? `Overlaps ${title}` : undefined;
  };
  const set = (id: string, patch: Partial<RowState>) =>
    setRows((current) => {
      const base = current[id] ?? state(id);
      return base ? { ...current, [id]: { ...base, ...patch } } : current;
    });

  const add = async () => {
    if (busy.current || ticked.length === 0 || connectivity === 'offline') return;
    // A suggested time that has passed since the sheet opened: ask again before saving.
    const stale = ticked.filter((task) => state(task.id)!.startMs <= now().getTime());
    if (stale.length > 0) {
      for (const task of stale) {
        const fresh = initial.get(task.id);
        set(task.id, fresh && fresh > now().getTime() ? { startMs: fresh } : { ticked: false });
      }
      setNotice('Some times have already passed. Check the times, then tap Add again.');
      return;
    }
    busy.current = true;
    setSaving(true);
    setNotice(undefined);
    setResult(undefined);
    const saved = new Set(done);
    const problems: Record<string, string> = {};
    for (const task of ticked) {
      try {
        await planning.service.update(planning.credential(), task.id, {
          expected_version: task.version,
          scheduled_start_at: timestampInZone(isoOf(state(task.id)!.startMs), task.timezone),
        });
        saved.add(task.id);
      } catch (error) {
        problems[task.id] = mapPlanningFailure(error).message;
        await planning.recover(error);
      }
    }
    busy.current = false;
    setSaving(false);
    setDone(saved);
    setFailed(problems);
    if (saved.size > done.size) {
      await client.resetQueries({ queryKey: [...planningKeys.account(planning.account), 'plan'] });
      await client.invalidateQueries({
        queryKey: [...planningKeys.account(planning.account), 'today'],
      });
      onSaved();
    }
    const failures = Object.keys(problems).length;
    if (failures === 0) {
      AccessibilityInfo.announceForAccessibility?.(
        `Added ${ticked.length === 1 ? '1 time' : `${ticked.length} times`}.`,
      );
      onClose();
    } else {
      const text = `Added ${saved.size - done.size} of ${ticked.length}`;
      setResult(text);
      AccessibilityInfo.announceForAccessibility?.(text);
    }
  };

  const pickingTask = picking ? tasks.find((task) => task.id === picking) : undefined;
  const planDate = pickingTask?.scheduled_for_date;
  const confirmClock = (id: string, date: string, clock: string) => {
    const at = wallTimeCandidates(date, clock, zone);
    if (at.length !== 1) {
      setNotice('Choose a time that occurs once on this day.');
      return;
    }
    set(id, { startMs: Date.parse(at[0]!), ticked: true });
  };
  const addLabel =
    Object.keys(failed).length > 0
      ? 'Try again'
      : `Add ${ticked.length === 1 ? '1 time' : `${ticked.length} times`}`;
  const tick = (task: PlanDayItem, on: boolean) => (
    <DayPressable
      accessibilityRole="checkbox"
      accessibilityLabel={task.title}
      accessibilityState={{ checked: on, disabled: saving }}
      disabled={saving}
      onPress={() => set(task.id, { ticked: !on })}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: on ? daylight.colors.ink : 'transparent',
          borderWidth: on ? 0 : 2,
          borderColor: daylight.colors.circleRing,
        }}
      >
        {on ? <Icon name="check" size={16} strokeWidth={3} color="onInk" /> : null}
      </View>
    </DayPressable>
  );

  return (
    <>
      <BottomSheet
        visible={visible}
        accessibilityLabel="Plan my day"
        onRequestClose={saving ? undefined : onClose}
        dismissOnBackdrop={!saving}
      >
        <View style={{ gap: 14 }}>
          <View style={{ gap: 6 }}>
            <DayText
              variant="heading"
              accessibilityRole="header"
              style={{ fontSize: 28, lineHeight: 34 }}
            >
              Plan my day
            </DayText>
            <DayText variant="body" color="textSecondary">
              These fit in your free time. Change or untick any of them.
            </DayText>
          </View>
          {connectivity === 'offline' ? (
            <Banner variant="offline" message="Offline · connect to add these times" />
          ) : null}
          {notice ? <Banner variant="notice" message={notice} /> : null}
          {result ? <Banner variant="error" alert message={result} /> : null}
          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 6,
              borderRadius: 24,
              backgroundColor: daylight.colors.surface,
            }}
          >
            {open.map((task) => {
              const mine = state(task.id);
              const note = mine?.ticked ? overlapNote(task.id) : undefined;
              const problem = failed[task.id];
              return (
                <View key={task.id} style={{ minHeight: 66, justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {mine ? tick(task, mine.ticked) : <View style={{ width: 44 }} />}
                    <DayText variant="label" style={{ flex: 1, fontSize: 17, lineHeight: 22 }}>
                      {task.title}
                    </DayText>
                    {mine ? (
                      <DayPressable
                        accessibilityRole="button"
                        accessibilityLabel={`${task.title}, ${friendlyTime(isoOf(mine.startMs), zone)}. Change time`}
                        disabled={saving}
                        onPress={() => {
                          setPicking(task.id);
                        }}
                        style={{
                          minHeight: 44,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingLeft: 16,
                          paddingRight: 12,
                          borderRadius: 22,
                          backgroundColor: daylight.colors.surfaceMuted,
                        }}
                      >
                        <DayText variant="label" style={{ fontSize: 15, lineHeight: 20 }}>
                          {friendlyTime(isoOf(mine.startMs), zone)}
                        </DayText>
                        <Icon name="chev" size={14} color="textSecondary" />
                      </DayPressable>
                    ) : (
                      <DayText variant="label" color="textSecondary" style={{ fontSize: 14 }}>
                        No room this day
                      </DayText>
                    )}
                  </View>
                  {note ? (
                    <DayText
                      variant="caption"
                      color="accentStrong"
                      style={{ paddingLeft: 50, paddingBottom: 6 }}
                    >
                      {note}
                    </DayText>
                  ) : null}
                  {problem ? (
                    <DayText
                      variant="caption"
                      color="danger"
                      accessibilityRole="alert"
                      style={{ paddingLeft: 50, paddingBottom: 6 }}
                    >
                      {problem}
                    </DayText>
                  ) : null}
                </View>
              );
            })}
          </View>
          <DayText
            variant="body"
            color="textSecondary"
            style={{ fontSize: 15, paddingHorizontal: 8 }}
          >
            Nothing changes until you tap Add.
          </DayText>
          <Button
            label={addLabel}
            loading={saving}
            disabled={ticked.length === 0 || saving || connectivity === 'offline'}
            onPress={() => void add()}
          />
          <Button label="Not now" variant="text" disabled={saving} onPress={onClose} />
        </View>
      </BottomSheet>
      {picking && pickingTask && planDate ? (
        <NativePicker
          mode="time"
          value={state(picking) ? new Date(state(picking)!.startMs) : pickerDate(planDate, zone)}
          zone={zone}
          label="Choose a time"
          onConfirm={(value) => {
            const at = wallTimeCandidates(
              planDate,
              new Intl.DateTimeFormat('en-GB', {
                timeZone: zone,
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
              }).format(value),
              zone,
            );
            if (at.length === 1) set(picking, { startMs: Date.parse(at[0]!), ticked: true });
            else setNotice('Choose a time that occurs once on this day.');
          }}
          onConfirmWall={(wall) => confirmClock(picking, planDate, wall.clock)}
          onClose={() => setPicking(undefined)}
        />
      ) : null}
    </>
  );
}
