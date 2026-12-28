import type { Workout, WorkoutEntry, WorkoutOverview } from '../types';
import { addDays, isoWeekday, listWords, weekStart, weekdayName } from './dates';
import { doneCount, isDone } from './records';
import { weekOf, type DayState, type Schedule } from './schedule';
import { countOf } from './words';

export type WentUp = { key: string; name: string; was: WorkoutEntry; now: WorkoutEntry };
export type WeekReport = {
  from: string;
  to: string;
  /** Not over yet. */
  going: boolean;
  done: number;
  goal: number;
  sets: number;
  days: { date: string; state: DayState; sets: number }[];
  workouts: Workout[];
  up: WentUp[];
  /** What the coach sees. Facts and never a grade. */
  headline: string;
  text: string;
};

const top = (entry: WorkoutEntry) =>
  Math.max(0, ...entry.sets.filter(isDone).map((set) => set.load_grams ?? 0));
const total = (entry: WorkoutEntry) => entry.sets.reduce((sum, set) => sum + (set.amount ?? 0), 0);
/** More weight, or the same weight with more in total. */
const isMore = (now: WorkoutEntry, was: WorkoutEntry) =>
  top(now) > top(was) || (top(now) === top(was) && total(now) > total(was));

/** One week of training, from finished workouts only. */
export function weekReport(
  overview: WorkoutOverview,
  schedule: Schedule,
  date: string,
): WeekReport {
  const from = weekStart(date);
  const to = addDays(from, 6);
  const week = weekOf(schedule, from);
  const inWeek = ({ local_date: day }: Workout) => day >= from && day <= to;
  const workouts = overview.recent_workouts.filter(inWeek);
  const setsOn = (day: string) =>
    schedule.workoutsOn(day).reduce((sum, workout) => sum + doneCount(workout).done, 0);
  const days = week.days.map((day) => ({ ...day, sets: setsOn(day.date) }));

  // Newest first, so the first time in the week is this week's last one.
  const entriesOf = (list: readonly Workout[]) => {
    const found = new Map<string, WorkoutEntry>();
    for (const entry of list.flatMap((workout) => workout.entries))
      if (entry.sets.some(isDone) && !found.has(entry.exercise_key))
        found.set(entry.exercise_key, entry);
    return found;
  };
  const before = entriesOf(overview.recent_workouts.filter((one) => one.local_date < from));
  const now = entriesOf(workouts);
  const up = [...now].flatMap(([key, entry]) => {
    const was = before.get(key);
    return was && isMore(entry, was) ? [{ key, name: entry.exercise_name, was, now: entry }] : [];
  });
  const isNew = workouts.length > 0 && [...now.keys()].every((key) => !before.has(key));

  const missed = week.days
    .filter((day) => day.state === 'missed' && schedule.choiceOn(day.date)?.choice !== 'moved')
    .map((day) => weekdayName(isoWeekday(day.date)));
  const sore = overview.rest_notes.some(
    (note) => note.feeling === 'very_sore' && note.local_date >= from && note.local_date <= to,
  );
  const going = schedule.today <= to;
  return {
    from,
    to,
    going,
    done: week.done,
    goal: week.goal,
    sets: days.reduce((sum, day) => sum + day.sets, 0),
    days,
    workouts,
    up,
    headline: up.length
      ? `${countOf(up.length, 'exercise')} went up`
      : isNew
        ? 'I know your starting numbers now'
        : workouts.length
          ? 'You kept your level'
          : 'A quiet week',
    text: [
      missed.length > 0 &&
        `${listWords(missed)} ${missed.length === 1 ? 'has' : 'have'} no workout. I don’t know why, so I don’t count it as bad.`,
      sore && 'You felt very sore on a rest day.',
      going
        ? workouts.length
          ? 'Next time I ask for the next small step.'
          : 'Your plan is ready when you are.'
        : isNew
          ? 'Every week after this one is compared with them.'
          : workouts.length
            ? 'Every set you logged is in here.'
            : 'Nothing was logged. That is fine too.',
    ]
      .filter(Boolean)
      .join(' '),
  };
}

/**
 * How far back a week can be shown honestly. The oldest week may be cut off when there are more
 * workouts than the phone has, and choices about days are known for ten weeks.
 */
const MOST_WEEKS = 9;
export function firstWeek(overview: WorkoutOverview, today: string): string {
  const oldest = overview.recent_workouts.at(-1)?.local_date ?? today;
  const start = weekStart(oldest);
  const whole = overview.has_more_workouts ? addDays(start, 7) : start;
  const limit = addDays(weekStart(today), -7 * MOST_WEEKS);
  return whole > limit ? whole : limit;
}
