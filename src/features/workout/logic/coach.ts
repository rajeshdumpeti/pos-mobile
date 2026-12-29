import type { DayExercise, WeightUnit, Workout, WorkoutEntry, WorkoutOverview } from '../types';
import { daysBetween } from './dates';
import { loadStep } from './exercises';
import { isOneGo, roundToStep, shownLoad, toGrams } from './units';

/**
 * The coach: fixed rules, no AI, always with a reason. The same history gives the same answer on
 * every phone, with or without a signal. It gives no advice about pain, injuries or health.
 */
export type NextStep = {
  amount: number;
  loadGrams: number | null;
  /** One line that says why. */
  why: string;
  goesUp: boolean;
  /** What "same as last time" means here: the least that was done in every set, and its weight. */
  before?: { amount: number; loadGrams: number | null };
  /** The person chose these numbers, not the coach. */
  isChoice?: boolean;
  last?: LastTime;
};
export type LastTime = { workout: Workout; entry: WorkoutEntry };

export const SAME_AS_LAST = 'Same as last time.';
const AWAY_DAYS = 14;
const MOST_REPS = 25;
const MOST_SECONDS = 120;

type Facts = Pick<WorkoutOverview, 'recent_workouts' | 'next_targets'>;

const doneSets = (entry: WorkoutEntry) => entry.sets.filter((set) => set.amount !== null);

/** Every time this exercise was really done, newest first. */
export function pastTimes(facts: Facts, key: string): LastTime[] {
  return facts.recent_workouts.flatMap((workout) => {
    const entry = workout.entries.find(
      (item) => item.exercise_key === key && doneSets(item).length > 0,
    );
    return entry ? [{ workout, entry }] : [];
  });
}

/** All planned sets were done, each with at least the target. */
export function reachedTarget(entry: WorkoutEntry): boolean {
  const done = doneSets(entry);
  return (
    done.length >= Math.max(1, entry.planned_set_count) &&
    done.every((set) => (set.amount ?? 0) >= entry.target_amount)
  );
}
const loadOf = (entry: WorkoutEntry) => doneSets(entry)[0]?.load_grams ?? null;
/** What every set reached. */
const least = (entry: WorkoutEntry) =>
  Math.min(...doneSets(entry).map((set) => set.amount ?? entry.target_amount));

export function nextStep(
  exercise: DayExercise,
  facts: Facts,
  today: string,
  unit: WeightUnit,
): NextStep {
  const { exercise_key: key, measure, target_amount: goal } = exercise;
  const past = pastTimes(facts, key);
  const last = past[0];

  const { today: own } = exercise;
  if (own) {
    // Nobody said a weight: the last one, or the person finds it at the gym.
    const load = own.loadGrams ?? (last ? loadOf(last.entry) : null);
    return {
      amount: own.amount,
      loadGrams: measure === 'load_reps' ? load : null,
      why:
        measure === 'load_reps' && load === null
          ? 'You added this for today. Pick a weight that feels easy.'
          : last && !own.added && own.amount === least(last.entry) && load === loadOf(last.entry)
            ? SAME_AS_LAST
            : 'Your numbers for today.',
      goesUp: false,
      isChoice: true,
      last,
    };
  }

  const chosen = facts.next_targets.find((target) => target.exercise_key === key);
  if (chosen && (!last || Date.parse(chosen.set_at) > Date.parse(last.workout.finished_at)))
    return {
      amount: chosen.target_amount,
      loadGrams: measure === 'load_reps' ? chosen.load_grams : null,
      why: 'Your choice.',
      goesUp: false,
      isChoice: true,
      last,
    };

  if (!last)
    return {
      amount: goal,
      loadGrams: exercise.start_load_grams ?? null,
      why:
        measure === 'load_reps'
          ? exercise.start_load_grams == null
            ? 'First time. Pick a weight that feels easy.'
            : 'First time, so start light. It should feel easy. If not, change the weight.'
          : 'First time. Stop when it feels hard.',
      goesUp: false,
    };

  const step = loadStep(key, unit);
  const load = loadOf(last.entry);
  const target = last.entry.target_amount;
  // A lower goal in the plan counts at once.
  const amount = measure === 'load_reps' ? Math.min(target, goal) : target;
  const same = (why: string): NextStep => ({ amount, loadGrams: load, why, goesUp: false, last });

  if (daysBetween(last.workout.local_date, today) >= AWAY_DAYS && load)
    return {
      ...same('You were away for a while, so we start a little lighter.'),
      loadGrams: lighter(load, 0.9, step, unit),
    };

  if (reachedTarget(last.entry)) {
    if (isOneGo(measure)) return same('Same as last time. That went well.');
    // Someone who did more than was asked goes on from there.
    const reached = least(last.entry);
    const before = { amount: reached, loadGrams: load };
    if (!load) {
      const isTime = measure === 'seconds';
      const most = isTime ? MOST_SECONDS : MOST_REPS;
      if (reached >= most) return same('You are at the top. Keep it there.');
      return {
        ...same(isTime ? '5 seconds more than last time.' : '1 rep more than last time.'),
        amount: Math.min(most, reached + (isTime ? 5 : 1)),
        goesUp: true,
        before,
      };
    }
    if (reached < goal)
      return {
        ...same('Same weight, 1 rep more than last time.'),
        amount: reached + 1,
        goesUp: true,
        before,
      };
    return {
      amount: Math.max(1, goal - 2),
      loadGrams: roundToStep(load, step, unit) + toGrams(step, unit),
      why: 'You did every set. A little more weight, fewer reps.',
      goesUp: true,
      before,
      last,
    };
  }

  const before = past[1];
  if (
    load &&
    before &&
    loadOf(before.entry) !== null &&
    shownLoad(loadOf(before.entry)!, unit) === shownLoad(load, unit) &&
    !reachedTarget(before.entry)
  )
    return {
      ...same('Two hard times, so a little lighter.'),
      loadGrams: lighter(load, 0.92, step, unit),
    };
  return same(`Same again. Try to reach ${amount} in every set.`);
}

/** At least one real step lighter, never below one step. */
function lighter(load: number, share: number, step: number, unit: WeightUnit): number {
  const rounded = roundToStep(load * share, step, unit);
  return rounded < load ? rounded : Math.max(toGrams(step, unit), load - toGrams(step, unit));
}
