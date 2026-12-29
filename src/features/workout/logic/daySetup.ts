import type {
  DayExercise,
  DaySession,
  DaySetup,
  PlanExercise,
  PlanSession,
  SetupExercise,
  SetupValues,
} from '../types';

/**
 * What the person prepared for one day: when, which workout, and other exercises or numbers. It is
 * laid over the plan and never changes it, so tomorrow everything is as it was.
 */
export const emptySetup: SetupValues = {
  plan_session_id: null,
  start_time: null,
  exercises: [],
};
export const valuesOf = (setup: DaySetup | undefined): SetupValues =>
  setup
    ? {
        plan_session_id: setup.plan_session_id,
        start_time: setup.start_time,
        exercises: setup.exercises,
      }
    : emptySetup;
export const isSetupEmpty = (setup: SetupValues) =>
  !setup.plan_session_id && !setup.start_time && setup.exercises.length === 0;

/** The same limit as the server. */
export const MOST_TODAY = 30;

/** The session of the plan with everything that was prepared for the day. */
export function withSetup(session: PlanSession, setup: SetupValues | undefined): DaySession {
  if (!setup) return session;
  const own = new Map(setup.exercises.map((item) => [item.exercise_key, item]));
  const planned = new Set(session.exercises.map((item) => item.exercise_key));
  const exercises = [
    ...session.exercises.flatMap((exercise) => {
      const change = own.get(exercise.exercise_key);
      if (!change) return [exercise];
      return change.change === 'left_out' ? [] : [withNumbers(exercise, change, false)];
    }),
    // Numbers for an exercise of another session have nothing to change here.
    ...setup.exercises
      .filter((item) => item.change === 'added' && !planned.has(item.exercise_key))
      .map((item) => withNumbers(asExercise(item), item, true)),
  ];
  // Everything left out: the plan is a better answer than an empty workout.
  return { ...session, exercises: exercises.length ? exercises : session.exercises };
}

export const hasExtras = (setup: SetupValues) =>
  setup.exercises.some((item) => item.change === 'added');
/** Only what was added, for a day that has no workout of the plan. */
export const asExtras = (setup: SetupValues): DayExercise[] =>
  setup.exercises
    .filter((item) => item.change === 'added')
    .map((item) => withNumbers(asExercise(item), item, true));

const asExercise = (item: SetupExercise): PlanExercise => ({
  exercise_key: item.exercise_key,
  exercise_name: item.exercise_name,
  measure: item.measure,
  area: item.area,
  set_count: item.set_count,
  target_amount: item.target_amount,
  start_load_grams: null,
});
const withNumbers = (exercise: PlanExercise, item: SetupExercise, added: boolean) => ({
  ...exercise,
  set_count: item.set_count,
  // A lighter day never lowers what the plan works up to.
  target_amount: exercise.measure === 'load_reps' ? exercise.target_amount : item.target_amount,
  today: {
    added,
    amount: item.target_amount,
    loadGrams: item.load_grams ?? null,
    amounts: item.set_amounts ?? null,
  },
});

/** Puts exercises in, each one in place of what was there for the same key. */
export function putExercises(setup: SetupValues, items: readonly SetupExercise[]): SetupValues {
  const keys = new Set(items.map((item) => item.exercise_key));
  return {
    ...setup,
    exercises: [...setup.exercises.filter((item) => !keys.has(item.exercise_key)), ...items],
  };
}
/** Not today. An exercise of the plan is left out, one that was added is simply gone. */
export function takeOut(setup: SetupValues, exercise: PlanExercise, isPlanned: boolean) {
  const rest = {
    ...setup,
    exercises: setup.exercises.filter((item) => item.exercise_key !== exercise.exercise_key),
  };
  if (!isPlanned) return rest;
  const { exercise_key, exercise_name, measure, area, set_count, target_amount } = exercise;
  return putExercises(rest, [
    {
      exercise_key,
      exercise_name,
      measure,
      area,
      set_count,
      target_amount,
      load_grams: null,
      set_amounts: null,
      change: 'left_out',
    },
  ]);
}
