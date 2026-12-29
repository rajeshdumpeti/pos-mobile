import type { DaySession, SetupValues, WeightUnit, WorkoutOverview } from '../types';
import { nextStep } from './coach';
import { putExercises } from './daySetup';

/**
 * "A little more" or "Same as last time", for a whole workout with one tap. The coach's own numbers
 * are the first one. The second is kept as numbers for this day only, so next time the coach goes
 * on from what was really done.
 */
export type Pace = 'more' | 'same';

type Facts = Pick<WorkoutOverview, 'recent_workouts' | 'next_targets'>;

/** The exercises of the plan that would go up on this day, without what was chosen by hand. */
function goingUp(session: DaySession, facts: Facts, today: string, unit: WeightUnit) {
  return session.exercises.flatMap((exercise) => {
    if (exercise.today?.added) return [];
    const { today: own, ...planned } = exercise;
    const step = nextStep(planned, facts, today, unit);
    return step.goesUp && step.before ? [{ exercise: planned, own, before: step.before }] : [];
  });
}

/** Nothing when no exercise goes up: then there is nothing to choose. */
export function paceOf(
  session: DaySession,
  facts: Facts,
  today: string,
  unit: WeightUnit,
): Pace | undefined {
  const up = goingUp(session, facts, today, unit);
  if (up.length === 0) return undefined;
  return up.every(
    ({ own, before }) =>
      own && own.amount === before.amount && (own.loadGrams ?? null) === before.loadGrams,
  )
    ? 'same'
    : 'more';
}

export function withPace(
  setup: SetupValues,
  pace: Pace,
  session: DaySession,
  facts: Facts,
  today: string,
  unit: WeightUnit,
): SetupValues {
  const up = goingUp(session, facts, today, unit);
  if (pace === 'same')
    return putExercises(
      setup,
      up.map(({ exercise, before }) => ({
        exercise_key: exercise.exercise_key,
        exercise_name: exercise.exercise_name,
        measure: exercise.measure,
        area: exercise.area,
        change: 'changed',
        set_count: exercise.set_count,
        target_amount: before.amount,
        load_grams: before.loadGrams,
        set_amounts: null,
      })),
    );
  const keys = new Set(up.map(({ exercise }) => exercise.exercise_key));
  return {
    ...setup,
    exercises: setup.exercises.filter(
      (item) => item.change !== 'changed' || !keys.has(item.exercise_key),
    ),
  };
}
