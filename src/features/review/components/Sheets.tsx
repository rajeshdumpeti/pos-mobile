import { ofDay } from '@/features/food/logic/day';
import { totalLabel } from '@/features/food/logic/numbers';
import { proteinDays, proteinOf } from '@/features/food/logic/weekFood';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { BottomSheet, DayText, TextField } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { friendlyTime } from '@/features/today/presentation';
import { localDate, minutesInZone } from '@/features/today/time';
import type { PlanItem } from '@/features/today/types';
import { NumberStep, readNumber } from '@/features/workout/components/NumberStep';
import { Action, Row } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { daysBetween, listWords, longDate } from '@/features/workout/logic/dates';
import { clockOf, slotAt, type Observation, type Slot } from '../logic/coach';
import { finishedOn, workoutsOn, type Facts } from '../logic/facts';
import { countOf, dayAndTime, hoursAndMinutes, shortDay, weekdayOf } from '../logic/words';
import { Records } from './Details';
import { Choice, Choices } from './parts';

/** The past can be corrected this far back. The server has the same limit. */
const CORRECT_DAYS = 31;
export const canCorrect = (date: string, today: string) =>
  date <= today && daysBetween(date, today) <= CORRECT_DAYS;

/** One sheet for the whole screen. What was in it stays while it leaves. */
export function SheetHost<S extends object>({
  sheet,
  onClose,
  children,
}: {
  sheet: S | undefined;
  onClose: () => void;
  children: (sheet: S) => ReactNode;
}) {
  const [last, setLast] = useState(sheet);
  if (sheet && sheet !== last) setLast(sheet);
  const shown = sheet ?? last;
  return (
    <BottomSheet
      visible={Boolean(sheet)}
      accessibilityLabel="Review"
      glass
      dismissOnBackdrop
      onRequestClose={onClose}
    >
      {shown ? children(shown) : null}
    </BottomSheet>
  );
}

export function Title({ title, text }: { title: string; text?: string }) {
  return (
    <View style={{ gap: 5 }}>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      {text ? <DayText color="textSecondary">{text}</DayText> : null}
    </View>
  );
}
function Box({ children }: { children: ReactNode }) {
  const { colors } = useTheme().daylight;
  return (
    <View style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.border }}>{children}</View>
  );
}
function Small({
  label,
  spoken,
  onPress,
  disabled,
}: {
  label: string;
  spoken: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const { colors } = useTheme().daylight;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken}
      disabled={disabled}
      onPress={onPress}
      radius={22}
      style={{
        minHeight: 44,
        paddingHorizontal: 14,
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <DayText variant="label">{label}</DayText>
    </Touch>
  );
}

const clocks = [
  { clock: '09:00', label: 'Morning' },
  { clock: '12:30', label: 'Midday' },
  { clock: '16:00', label: 'Afternoon' },
  { clock: '20:00', label: 'Evening' },
];

/** Everything of one day, and a way to correct it. */
export function DayRecords({
  date,
  facts,
  busy,
  onDone,
  onNotDone,
  onWater,
  onWorkout,
  onClose,
}: {
  date: string;
  facts: Facts;
  busy: boolean;
  onDone: (item: PlanItem, clock: string) => void;
  onNotDone: (item: PlanItem) => void;
  onWater: () => void;
  onWorkout: (id: string) => void;
  onClose: () => void;
}) {
  const [asking, setAsking] = useState<PlanItem>();
  const can = canCorrect(date, facts.today);
  if (asking) {
    const now = date === facts.today ? minutesInZone(new Date(), facts.zone) : 24 * 60;
    // Nothing can be done before it was written down, or later than now.
    const created = new Date(asking.created_at);
    const from = localDate(created, facts.zone) === date ? minutesInZone(created, facts.zone) : 0;
    const fits = clocks.filter(({ clock }) => {
      const minute = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
      return minute <= now && minute >= from;
    });
    return (
      <>
        <Title title="About when?" text={`${asking.title}, ${weekdayOf(date)}`} />
        <Choices>
          {(fits.length ? fits : [{ clock: '23:59', label: 'Just now' }]).map(
            ({ clock, label }) => (
              <Choice
                key={clock}
                label={label}
                disabled={busy}
                onPress={() => onDone(asking, clock)}
              />
            ),
          )}
        </Choices>
        <Action label="Back" onPress={() => setAsking(undefined)} />
      </>
    );
  }
  const done = finishedOn(facts, date);
  const open = facts.open.filter((item) => item.scheduled_for_date === date);
  const workouts = workoutsOn(facts, date);
  const water = facts.water?.days.find((day) => day.date === date);
  const focus = facts.focus?.days.find((day) => day.date === date)?.seconds ?? 0;
  const eaten = facts.food ? ofDay(facts.food.entries, date) : [];
  const rows = [
    ...done.map(({ item }) => ({
      key: item.id,
      node: (
        <Row
          icon="check"
          tone="success"
          title={item.title}
          line={`Done at ${friendlyTime(item.completed_at!, facts.zone)}`}
          last
        />
      ),
      action: can ? (
        <Small
          label="Not done"
          spoken={`${item.title} was not done`}
          disabled={busy}
          onPress={() => onNotDone(item)}
        />
      ) : null,
    })),
    ...open.map((item) => ({
      key: item.id,
      node: <Row icon="moon" tone="quiet" title={item.title} line="Open" last />,
      action: can ? (
        <Small
          label="I did it"
          spoken={`I did ${item.title}`}
          disabled={busy}
          onPress={() => setAsking(item)}
        />
      ) : null,
    })),
    ...workouts.map((workout) => ({
      key: workout.id,
      node: (
        <Row
          icon="dumbbell"
          tone="success"
          title={workout.name}
          line="Workout"
          onPress={() => onWorkout(workout.id)}
          last
        />
      ),
      action: null,
    })),
    ...(water
      ? [
          {
            key: 'water',
            node: (
              <Row
                icon="drop"
                tone="quiet"
                title="Water"
                line={water.count ? countOf(water.count, 'glass') : 'Not logged'}
                onPress={can ? onWater : undefined}
                last
              />
            ),
            action: null,
          },
        ]
      : []),
    ...(facts.food
      ? [
          {
            key: 'food',
            node: (
              <Row
                icon="meal"
                tone={eaten.length ? 'success' : 'quiet'}
                title="Food"
                line={
                  eaten.length
                    ? `${countOf(eaten.length, 'food')}, ${totalLabel(proteinOf(eaten))} g protein`
                    : 'Not logged'
                }
                last
              />
            ),
            action: null,
          },
        ]
      : []),
    ...(focus > 0
      ? [
          {
            key: 'focus',
            node: (
              <Row icon="clock" tone="success" title="Focus" value={hoursAndMinutes(focus)} last />
            ),
            action: null,
          },
        ]
      : []),
  ];
  return (
    <>
      <Title
        title={longDate(date)}
        text={can ? 'Something wrong? Correct it here.' : 'This is too long ago to correct.'}
      />
      <Box>
        {rows.length ? (
          rows.map(({ key, node, action }) => (
            <View key={key} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>{node}</View>
              {action ? <View style={{ paddingRight: 12 }}>{action}</View> : null}
            </View>
          ))
        ) : (
          <DayText color="textSecondary" style={{ padding: 16 }}>
            Nothing is known about this day.
          </DayText>
        )}
      </Box>
      <Action label="Close" onPress={onClose} />
    </>
  );
}

export function WaterRecord({
  date,
  facts,
  busy,
  onSave,
  onClose,
}: {
  date: string;
  facts: Facts;
  busy: boolean;
  onSave: (count: number) => void;
  onClose: () => void;
}) {
  const was = facts.water?.days.find((day) => day.date === date)?.count ?? 0;
  const goal = facts.water?.goal ?? 8;
  const [text, setText] = useState(String(was));
  const count = readNumber(text, false);
  const fits = count !== undefined && count <= goal;
  return (
    <>
      <Title
        title={`Water on ${weekdayOf(date)}`}
        text={was ? 'Correct it if it is not right.' : 'Not logged. Do you remember it?'}
      />
      <NumberStep label="glasses" text={text} onChange={setText} min={0} max={goal} />
      <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
        {fits ? (count === 0 ? 'Not logged' : `of ${goal} glasses`) : `From 0 to ${goal} glasses`}
      </DayText>
      <Action
        kind="primary"
        label="Save"
        busy={busy}
        disabled={!fits}
        onPress={() => (count === was ? onClose() : onSave(count!))}
      />
      <Action label="Close" onPress={onClose} />
    </>
  );
}

/** "How I know": the records behind what the coach said. */
export function Proof({
  said,
  facts,
  onClose,
}: {
  said: Observation;
  facts: Facts;
  onClose: () => void;
}) {
  const trained = new Set(facts.training?.workouts.map((one) => one.local_date));
  const days = facts.water?.days.filter((day) => day.count !== null) ?? [];
  return (
    <>
      <Title
        title="How I know"
        text={
          said.code === 'water_training'
            ? 'Your glasses. Days without a log are left out.'
            : 'The time you finished each thing.'
        }
      />
      {said.code === 'water_training' ? (
        <Box>
          {days.map(({ date, count }, index) => (
            <Row
              key={date}
              title={weekdayOf(date)}
              line={trained.has(date) ? 'Training day' : 'Other day'}
              value={count ? countOf(count, 'glass') : 'Not logged'}
              last={index === days.length - 1}
            />
          ))}
        </Box>
      ) : (
        <Records finished={facts.finished} zone={facts.zone} />
      )}
      <Action label="Close" onPress={onClose} />
    </>
  );
}

/** A few own words. */
export function Words({
  label,
  hint = 'Only you can see it.',
  value,
  limit,
  required = false,
  busy,
  onSave,
}: {
  label: string;
  hint?: string;
  value: string | null;
  limit: number;
  /** For the name of a task: it cannot stay empty. */
  required?: boolean;
  busy: boolean;
  onSave: (value: string | null) => void;
}) {
  const [text, setText] = useState(value ?? '');
  const clean = text.trim();
  return (
    <>
      <TextField
        label={label}
        hint={hint}
        formField
        autoFocus
        autoGrow={5}
        value={text}
        maxLength={limit}
        onChangeText={setText}
      />
      <Action
        kind="primary"
        label="Save"
        busy={busy}
        disabled={required && !clean}
        onPress={() => onSave(clean || null)}
      />
    </>
  );
}

const times = ['08:00', '09:30', '12:30', '17:30', '20:30'];
/** Another day or time for the change. */
export function When({
  slot,
  dates,
  zone,
  onSave,
}: {
  slot: Slot;
  dates: readonly string[];
  zone: string;
  onSave: (slot: Slot) => void;
}) {
  const [date, setDate] = useState(slot.date);
  const [clock, setClock] = useState(clockOf(slot, zone));
  const chosen = slotAt(date, clock, zone);
  const offered = clock && !times.includes(clock) ? [...times, clock].sort() : times;
  return (
    <>
      <Title title="When?" />
      <Choices>
        {dates.map((day) => (
          <Choice
            key={day}
            role="radio"
            label={shortDay(day)}
            spoken={longDate(day)}
            selected={day === date}
            onPress={() => setDate(day)}
          />
        ))}
      </Choices>
      <Choices>
        {offered.map((time) => {
          const at = slotAt(date, time, zone).start;
          return at ? (
            <Choice
              key={time}
              role="radio"
              label={friendlyTime(at, zone)}
              selected={time === clock}
              onPress={() => setClock(time)}
            />
          ) : null;
        })}
        <Choice
          role="radio"
          label="Any time"
          selected={clock === null}
          onPress={() => setClock(null)}
        />
      </Choices>
      <Action
        kind="primary"
        label={`Use ${dayAndTime(chosen, zone)}`}
        onPress={() => onSave(chosen)}
      />
    </>
  );
}

/** What is counted, what is missing, and how the coach notices things. */
export function About({
  facts,
  taskCount,
  listed,
  onClose,
}: {
  facts: Facts;
  taskCount: number;
  listed: number;
  onClose: () => void;
}) {
  const missing =
    facts.water?.days.filter((day) => day.count === undefined).map((day) => weekdayOf(day.date)) ??
    [];
  const noFood = facts.food
    ? proteinDays(facts.food).flatMap((day, index) =>
        day || facts.dates[index]! > facts.last ? [] : [weekdayOf(facts.dates[index]!)],
      )
    : [];
  const counted = [
    'tasks you marked as done',
    facts.training && 'finished workouts',
    facts.water && 'water',
    facts.food && 'the food you logged',
    facts.focus && 'finished focus rounds',
  ].filter((one): one is string => Boolean(one));
  return (
    <>
      <Title
        title="What is in here"
        text={`${longDate(facts.start)} to ${longDate(facts.last)}, in your phone’s timezone.`}
      />
      <Box>
        <Row
          icon="check"
          tone="success"
          title="Counted"
          line={`${sentence(listWords(counted))}.`}
        />
        <Row
          icon="info"
          tone="quiet"
          title="Missing"
          line={[
            missing.length > 0 && `Water on ${listWords(missing)}.`,
            noFood.length > 0 && `Food on ${listWords(noFood)}.`,
            missing.length + noFood.length > 0
              ? 'It is left out, never counted as zero.'
              : 'Nothing in this week.',
            taskCount > listed && `Only ${listed} of ${taskCount} tasks are shown.`,
          ]
            .filter(Boolean)
            .join(' ')}
        />
        <Row
          icon="eye"
          title="How I notice things"
          line="Fixed rules on your own records. With fewer than 10 finished things, or 3 days on each side, I say nothing."
        />
        <Row
          icon="moon"
          tone="quiet"
          title="Moved tasks"
          line="I know them since POS began to save them. Before that, I don’t."
          last
        />
      </Box>
      <Action label="Close" onPress={onClose} />
    </>
  );
}
const sentence = (words: string) => words[0]!.toUpperCase() + words.slice(1);
