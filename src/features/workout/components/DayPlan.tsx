import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { nextStep } from '../logic/coach';
import type { Schedule } from '../logic/schedule';
import { restNoteOn } from '../logic/days';
import { isDone } from '../logic/records';
import { plannedRow, sessionLine, setsLine } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { WorkoutOverview } from '../types';
import { useTraining } from '../TrainingContext';
import { Action, Row, RowCard, SectionTitle, Tile } from './parts';
import { RestDay } from './RestDay';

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
  const done = schedule.workoutsOn(date);
  const session = schedule.sessionOn(date);
  const state = schedule.stateOf(date);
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
      </>
    );
  if (session)
    return (
      <>
        <SectionTitle title={session.name} line={sessionLine(session)} />
        <RowCard>
          {session.exercises.map((exercise, index) => {
            const step = nextStep(exercise, overview, schedule.today, unit);
            return (
              <Row
                key={exercise.exercise_key}
                icon={step.goesUp ? 'chevUp' : exercise.area === 'cardio' ? 'heart' : 'dumbbell'}
                tone={step.goesUp || exercise.area === 'cardio' ? 'success' : 'accent'}
                last={index === session.exercises.length - 1}
                {...plannedRow(exercise, step, unit)}
                onPress={() => openExercise(exercise.exercise_key)}
              />
            );
          })}
        </RowCard>
      </>
    );
  if (state === 'rest' && date <= schedule.today)
    return <RestDay key={date} date={date} rest={restNoteOn(overview, date)} />;
  const words =
    state === 'missed'
      ? ['No workout logged', 'No problem. It does not count against you.']
      : state === 'skipped'
        ? ['Skipped', 'No problem. It does not count against you.']
        : state === 'before'
          ? ['Before you started', 'Your plan begins later.']
          : ['Rest day', 'Nothing planned.'];
  return (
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
  );
}
