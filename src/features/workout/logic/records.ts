import type { PlanExercise, Workout, WorkoutEntry, WorkoutOverview, WorkoutSet } from '../types';
import { daysBetween } from './dates';
import type { SetValues } from './training';

/** Pure questions about finished workouts: what was done, what was best, what a correction does. */
export const isDone = (set: WorkoutSet) => set.amount !== null;
export const doneCount = (workout: Workout) => {
  const sets = workout.entries.flatMap((entry) => entry.sets);
  return { done: sets.filter(isDone).length, all: sets.length };
};
export const workoutMinutes = (workout: Workout) =>
  Math.max(
    1,
    Math.round((Date.parse(workout.finished_at) - Date.parse(workout.started_at)) / 60_000),
  );

/** The plan's own numbers for this exercise. One that is not in the plan keeps its own goal. */
export function plannedAs(entry: WorkoutEntry, overview?: WorkoutOverview): PlanExercise {
  return (
    inPlan(entry.exercise_key, overview) ?? {
      exercise_key: entry.exercise_key,
      exercise_name: entry.exercise_name,
      measure: entry.measure,
      area: entry.area,
      set_count: Math.max(1, entry.planned_set_count || entry.sets.length),
      target_amount: entry.goal_amount,
      start_load_grams: null,
    }
  );
}
const inPlan = (key: string, overview?: WorkoutOverview) =>
  overview?.plan?.sessions
    .flatMap((session) => session.exercises)
    .find((item) => item.exercise_key === key);

/** An exercise by its key, from the plan or from what was done before. */
export function knownAs(key: string, overview: WorkoutOverview): PlanExercise | undefined {
  const planned = inPlan(key, overview);
  if (planned) return planned;
  const entry = overview.recent_workouts
    .flatMap((workout) => workout.entries)
    .find((item) => item.exercise_key === key);
  return entry && plannedAs(entry, overview);
}

/**
 * The heaviest set, and with the same weight the one with more reps. Only for exercises with a
 * weight, and only from two workouts on: one set alone is not a best.
 */
export function bestSet(times: readonly { entry: WorkoutEntry }[]): WorkoutSet | undefined {
  if (times.length < 2) return undefined;
  return times
    .flatMap(({ entry }) => (entry.measure === 'load_reps' ? entry.sets : []))
    .filter((set) => isDone(set) && (set.load_grams ?? 0) > 0)
    .sort((a, b) => b.load_grams! - a.load_grams! || b.amount! - a.amount!)
    .at(0);
}

/** The server takes corrections for one year. */
export const canCorrect = (workout: Workout, today: string) =>
  daysBetween(workout.local_date, today) <= 365;

/** One set with its right numbers, or as not done. Planned values stay as they were. */
export function withSet(
  workout: Workout,
  entryIndex: number,
  setIndex: number,
  values: SetValues | null,
): Workout {
  return {
    ...workout,
    entries: workout.entries.map((entry, i) =>
      i !== entryIndex
        ? entry
        : {
            ...entry,
            // A set that was done after all means the exercise was not skipped.
            is_skipped: values ? false : entry.is_skipped,
            sets: entry.sets.map((set, k) =>
              k !== setIndex
                ? set
                : values
                  ? {
                      amount: values.amount,
                      load_grams: values.loadGrams,
                      distance_meters: values.distanceMeters,
                    }
                  : { amount: null, load_grams: null, distance_meters: null },
            ),
          },
    ),
  };
}
