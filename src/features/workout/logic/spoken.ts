import type { WeightUnit, Workout, WorkoutEntry, WorkoutOverview } from '../types';
import { pastTimes } from './coach';
import { daysBetween } from './dates';
import { praiseWorkout } from './praise';
import { isDone, workoutMinutes } from './records';
import { amountSpoken, distanceUnit, isOneGo, shownDistance } from './units';
import { countOf } from './words';

type Facts = Pick<WorkoutOverview, 'recent_workouts' | 'next_targets'>;
const doneSets = (entry: WorkoutEntry) => entry.sets.filter(isDone);
const amountOf = (entry: WorkoutEntry) =>
  doneSets(entry).reduce((sum, set) => sum + set.amount!, 0);

/** Kilometers or miles with one digit, the way it is said. */
const distanceOf = (entry: WorkoutEntry, unit: WeightUnit) =>
  Math.round(
    shownDistance(
      doneSets(entry).reduce((sum, set) => sum + (set.distance_meters ?? 0), 0),
      unit,
    ) * 10,
  ) / 10;
const distanceSpoken = (value: number, unit: WeightUnit) =>
  countOf(value, distanceUnit(unit) === 'km' ? 'kilometer' : 'mile');

/** What was better than the time before, in one sentence. Nothing when nothing was. */
function better(
  entry: WorkoutEntry,
  before: WorkoutEntry,
  unit: WeightUnit,
  than: string,
): string | undefined {
  const more = amountOf(entry) - amountOf(before);
  if (isOneGo(entry.measure)) {
    const [far, farBefore] = [distanceOf(entry, unit), distanceOf(before, unit)];
    const farther = Math.round((far - farBefore) * 10) / 10;
    if (farBefore > 0 && farther > 0)
      return `${distanceSpoken(farther, unit)} farther than ${than}`;
    // Less time is only faster over the same way.
    if (far > 0 && farther === 0 && entry.measure === 'minutes' && more < 0)
      return `${amountSpoken('minutes', -more)} faster than ${than}`;
    return more > 0 && (far === 0 || farBefore === 0)
      ? `${amountSpoken(entry.measure, more)} more than ${than}`
      : undefined;
  }
  const load = doneSets(entry)[0]?.load_grams ?? 0;
  const loadBefore = doneSets(before)[0]?.load_grams ?? 0;
  if (load > loadBefore) return `${entry.exercise_name}, heavier than ${than}`;
  return load === loadBefore && more > 0
    ? `${entry.exercise_name}, ${amountSpoken(entry.measure, more)} more than ${than}`
    : undefined;
}

/** What was better than the time before. Shown on the page and said out loud. */
export function comparedWithLast(workout: Workout, unit: WeightUnit, facts: Facts): string {
  const earlier = facts.recent_workouts
    .filter(
      (one) =>
        one.id !== workout.id && Date.parse(one.finished_at) < Date.parse(workout.finished_at),
    )
    .sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at));
  const lines = workout.entries.flatMap((entry) => {
    if (doneSets(entry).length === 0) return [];
    const last = pastTimes({ ...facts, recent_workouts: earlier }, entry.exercise_key)[0];
    if (!last || last.entry.measure !== entry.measure) return [];
    const isYesterday = daysBetween(last.workout.local_date, workout.local_date) === 1;
    return better(entry, last.entry, unit, isYesterday ? 'yesterday' : 'last time') ?? [];
  });
  const [first] = lines;
  if (!first) return praiseWorkout(workout, facts);
  return lines.length > 1
    ? `${first}. And more in ${countOf(lines.length - 1, 'other exercise')}.`
    : `${first}.`;
}

/**
 * What the coach says out loud after a workout: how much, how long, and what was better. A walk, run
 * or ride alone says its distance. How heavy stays on the page: others may hear this.
 */
export function workoutSpoken(
  workout: Workout,
  unit: WeightUnit,
  /** Nothing while the past is not known. Then nothing is said about it. */
  facts?: Facts,
): string {
  const entries = workout.entries.filter((entry) => doneSets(entry).length > 0);
  const [only] = entries;
  const parts: string[] = [];
  if (only && entries.length === 1 && isOneGo(only.measure)) {
    const distance = distanceOf(only, unit);
    if (distance > 0) parts.push(distanceSpoken(distance, unit));
    parts.push(amountSpoken(only.measure, amountOf(only)));
  } else
    parts.push(countOf(entries.length, 'exercise'), countOf(workoutMinutes(workout), 'minute'));
  const numbers = `${parts.join('. ')}.`;
  return facts ? `${numbers} ${comparedWithLast(workout, unit, facts)}` : numbers;
}
