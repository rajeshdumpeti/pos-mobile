import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner, DayText, GlassCard, SegmentedControl } from '@/design-system/daylight';
import { nextStep } from '../logic/coach';
import { valuesOf } from '../logic/daySetup';
import { daysBetween } from '../logic/dates';
import { paceOf, withPace } from '../logic/pace';
import { DAYS_AHEAD } from '../logic/talk';
import { useStart } from '../data/useStart';
import { useTellCoach } from '../tell/TellCoachContext';
import type { Schedule } from '../logic/schedule';
import { restNoteOn } from '../logic/days';
import { isDone } from '../logic/records';
import { extrasName, plannedRow, sessionLine, setsLine } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { DayExercise, WorkoutOverview } from '../types';
import { useTraining } from '../TrainingContext';
import { AddSomething } from './AddSomething';
import { Action, Row, RowCard, SectionTitle, Tile } from './parts';
import { RestDay } from './RestDay';
import { useTodayExercise } from './TodayExerciseSheet';
import { TodaySetup } from './TodaySetup';

const paces = [
  { key: 'more', label: 'A little more' },
  { key: 'same', label: 'Same as last time' },
] as const;

/** What one day holds: what was done, what is planned, or a calm line for a day without either. */
export function DayPlan({
  date,
  overview,
  schedule,
}: {
  date: string;
  overview: WorkoutOverview;
  schedule: Schedule;
}) {
  const router = useRouter();
  const openExercise = (key: string) =>
    router.navigate({ pathname: workoutRoutes.exercise, params: { key } });
  const { unsent } = useTraining();
  const waits = (id: string) => unsent.some((item) => item.id === id);
  const unit = schedule.plan?.weight_unit ?? 'kg';
  const { canPrepare, prepare, problem, busy } = useTellCoach();
  const { training, ready } = useTraining();
  const start = useStart();
  const changing = useTodayExercise(date, overview, schedule, unit);
  const done = schedule.workoutsOn(date);
  const session = schedule.sessionOn(date);
  const state = schedule.stateOf(date);
  const { today } = schedule;
  const away = daysBetween(today, date);
  // A day of the next week can be changed. While someone trains, today happens at the gym.
  const isMine = canPrepare && away >= 0 && away <= DAYS_AHEAD && !(training && date === today);
  const extras = schedule.extrasOn(date);
  const rowsOf = (exercises: readonly DayExercise[]) => (
    <RowCard>
      {exercises.map((exercise, index) => (
        <Row
          key={exercise.exercise_key}
          areas={[exercise.area]}
          last={index === exercises.length - 1}
          {...plannedRow(exercise, nextStep(exercise, overview, today, unit), unit)}
          onPress={() => (isMine ? changing.open(exercise) : openExercise(exercise.exercise_key))}
        />
      ))}
    </RowCard>
  );
  /** Under everything else: what the person added, and the button to add more. */
  const more = (
    <>
      {isMine && problem ? <Banner variant="error" alert message={problem} /> : null}
      {extras.length ? (
        <>
          <SectionTitle title="Added by you" line="Extra. Your plan stays as it is" />
          {rowsOf(extras)}
          {date === today && ready && !training ? (
            <Action
              label={`Start ${extrasName(extras)}`}
              onPress={() => start({ name: extrasName(extras), exercises: extras })}
            />
          ) : null}
        </>
      ) : null}
      {isMine ? <AddSomething date={date} schedule={schedule} /> : null}
      {changing.sheet}
    </>
  );
  if (done.length > 0)
    return (
      <>
        {done.map((workout) => (
          <View key={workout.id} style={{ gap: 14 }}>
            <SectionTitle
              title={workout.name}
              line={waits(workout.id) ? 'Done, not sent yet' : 'Done'}
            />
            <RowCard>
              {workout.entries.map((entry, index) => {
                const any = entry.sets.some(isDone);
                return (
                  <Row
                    key={`${entry.exercise_key}-${index}`}
                    icon={any ? 'check' : 'close'}
                    tone={any ? 'success' : 'quiet'}
                    title={entry.exercise_name}
                    line={[
                      setsLine(entry.sets, entry.measure, unit),
                      entry.replaces_exercise_name && `instead of ${entry.replaces_exercise_name}`,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    last={index === workout.entries.length - 1}
                    onPress={() => openExercise(entry.exercise_key)}
                  />
                );
              })}
            </RowCard>
            <Action
              label="Open this workout"
              spoken={`Open ${workout.name}`}
              onPress={() =>
                router.navigate({ pathname: workoutRoutes.details, params: { id: workout.id } })
              }
            />
          </View>
        ))}
        {more}
      </>
    );
  if (session) {
    const pace = isMine ? paceOf(session, overview, today, unit) : undefined;
    return (
      <>
        <SectionTitle title={session.name} line={sessionLine(session)} />
        {isMine ? <TodaySetup date={date} schedule={schedule} session={session} /> : null}
        {pace ? (
          <SegmentedControl
            options={paces}
            selectedKey={pace}
            onSelect={(next) => {
              if (next === pace || busy) return;
              const setup = valuesOf(schedule.setupOn(date));
              void prepare(
                date,
                withPace(setup, next, session, overview, today, unit),
                next === 'same' ? 'Same as last time' : 'A little more',
              );
            }}
          />
        ) : null}
        {rowsOf(session.exercises)}
        {more}
      </>
    );
  }
  if (state === 'rest' && date <= schedule.today)
    return (
      <>
        <RestDay key={date} date={date} rest={restNoteOn(overview, date)} />
        {more}
      </>
    );
  const words =
    state === 'missed'
      ? ['No workout logged', 'No problem. It does not count against you.']
      : state === 'skipped'
        ? ['Skipped', 'No problem. It does not count against you.']
        : state === 'before'
          ? ['Before you started', 'Your plan begins later.']
          : ['Rest day', 'Rest is part of the plan. You can still add something.'];
  return (
    <>
      <GlassCard radius={24} style={{ padding: 16, flexDirection: 'row', gap: 13 }}>
        <Tile icon="moon" tone="quiet" />
        <View style={{ flex: 1, gap: 2 }}>
          <DayText variant="label" style={{ fontSize: 16 }}>
            {words[0]}
          </DayText>
          <DayText variant="support" color="textSecondary">
            {words[1]}
          </DayText>
        </View>
      </GlassCard>
      {more}
    </>
  );
}
