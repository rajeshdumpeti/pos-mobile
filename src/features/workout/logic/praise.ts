import type { Workout, WorkoutEntry, WorkoutOverview } from '../types';
import { pastTimes } from './coach';
import { isFinished, type Training } from './training';
import { countOf } from './words';

/** Kind words at the gym. A set gets two words, an exercise a sentence, a workout the big moment. */
const forSets = ['Good set.', 'Strong.', 'That’s it.', 'One more behind you.'] as const;

const total = (sets: readonly { amount: number | null }[]) =>
  sets.reduce((sum, set) => sum + (set.amount ?? 0), 0);

/** After a tick on the exercise that is on the screen. */
export function praiseSet(training: Training): string | undefined {
  const exercise = training.exercises[training.at];
  const done = exercise?.sets.filter((set) => set.done) ?? [];
  if (!exercise || done.length === 0) return undefined;
  if (!isFinished(exercise)) return forSets[(done.length - 1) % forSets.length];
  const { last } = exercise;
  const heavier = (done[0]!.loadGrams ?? 0) > (last[0]?.loadGrams ?? 0);
  const more = done[0]!.loadGrams === (last[0]?.loadGrams ?? null) && total(done) > total(last);
  return last.length && (heavier || more)
    ? 'That is more than last time.'
    : 'Every set done. Well done.';
}

const wentUp = (entry: WorkoutEntry, before: WorkoutEntry) => {
  const now = entry.sets.filter((set) => set.amount !== null);
  const then = before.sets.filter((set) => set.amount !== null);
  const load = now[0]?.load_grams ?? 0;
  const old = then[0]?.load_grams ?? 0;
  return now.length > 0 && (load > old || (load === old && total(now) > total(then)));
};

/** The sentence under "Legs is done". Only what is true, and always kind. */
export function praiseWorkout(
  workout: Workout,
  facts: Pick<WorkoutOverview, 'recent_workouts' | 'next_targets'>,
): string {
  const earlier = facts.recent_workouts.filter(
    (one) => one.id !== workout.id && Date.parse(one.finished_at) < Date.parse(workout.finished_at),
  );
  if (earlier.length === 0) return 'Your first one. Starting is the hardest part.';
  const past = { ...facts, recent_workouts: earlier };
  const up = workout.entries.filter((entry) => {
    const before = pastTimes(past, entry.exercise_key)[0]?.entry;
    return before && wentUp(entry, before);
  }).length;
  return up
    ? `More than last time in ${countOf(up, 'exercise')}. Be proud of that.`
    : 'You came back and did it. That is what counts.';
}
