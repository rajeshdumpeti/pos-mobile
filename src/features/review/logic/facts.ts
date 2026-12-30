import type { DaylightMode } from '@/design-system/daylight';
import { sunColors } from '@/features/today/board/art';
import { localDate, minutesInZone } from '@/features/today/time';
import type { PlanItem } from '@/features/today/types';
import { addDays, weekStart } from '@/features/workout/logic/dates';
import type { Schedule } from '@/features/workout/logic/schedule';
import { firstWeek, weekReport, type WeekReport } from '@/features/workout/logic/week';
import type { WorkoutOverview } from '@/features/workout/types';
import type { WeekFood } from '@/features/food/logic/weekFood';
import type { ReviewWeek } from '../types';

/** The chart colour of each part, the same as on Today. */
export const partColors = (mode: DaylightMode, focus: string) => ({
  tasks: sunColors[mode].tasks,
  water: sunColors[mode].water,
  training: sunColors[mode].training,
  focus,
});

export type Finished = {
  item: PlanItem;
  /** The day and the minute of the day it was finished, on the phone's clock. */
  date: string;
  minute: number;
};
export type PutOff = {
  item: PlanItem;
  /** The days it was planned for, in order. At least three: it was moved at least twice. */
  path: string[];
  moves: number;
};
export type WaterWeek = {
  goal: number;
  /** The seven days. Undefined: not logged, which is not zero. Null: still to come. */
  days: { date: string; count: number | undefined | null }[];
  total: number;
  logged: number;
};
export type FocusWeek = {
  days: { date: string; seconds: number }[];
  seconds: number;
  top?: { title: string; seconds: number };
};
export type Facts = {
  start: string;
  end: string;
  today: string;
  zone: string;
  /** The seven dates, Monday first. */
  dates: string[];
  /** The last day that has begun. */
  last: string;
  /** Monday to Saturday of the week that is running. On Sunday the week can be looked at. */
  going: boolean;
  finished: Finished[];
  open: PlanItem[];
  putOff: PutOff[];
  /** Undefined: this part is off, hidden, or not known for this week. */
  training?: WeekReport;
  water?: WaterWeek;
  focus?: FocusWeek;
  food?: WeekFood;
};

/** Moved once is life. Twice or more, and the coach asks. */
export const STUCK_MOVES = 2;

export function factsOf(
  week: ReviewWeek,
  zone: string,
  parts: {
    showWater: boolean;
    showFocus: boolean;
    workout?: { overview: WorkoutOverview; schedule: Schedule };
    food?: WeekFood;
  },
): Facts {
  const { week_start: start, week_end: end, local_date: today } = week;
  const dates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const last = today < end ? today : end;
  const finished = week.tasks
    .flatMap(({ item }): Finished[] => {
      if (!item.completed_at) return [];
      const date = localDate(new Date(item.completed_at), zone);
      return date >= start && date <= end
        ? [{ item, date, minute: minutesInZone(item.completed_at, zone) }]
        : [];
    })
    .sort((a, b) => Date.parse(a.item.completed_at!) - Date.parse(b.item.completed_at!));
  const done = new Set(finished.map(({ item }) => item.id));
  return {
    start,
    end,
    today,
    zone,
    dates,
    last,
    going: today < end,
    finished,
    open: week.tasks
      .map(({ item }) => item)
      .filter(
        (item) =>
          !item.completed_at && item.scheduled_for_date >= start && item.scheduled_for_date <= last,
      ),
    putOff: week.tasks
      .filter(({ item, path }) => path.length > STUCK_MOVES && !done.has(item.id))
      .map(({ item, path }) => ({ item, path, moves: path.length - 1 }))
      .sort((a, b) => b.moves - a.moves),
    training: trainingOf(start, parts.workout),
    water: parts.showWater && week.water ? waterOf(week.water, dates, last) : undefined,
    focus: parts.showFocus && week.focus ? focusOf(week.focus, dates) : undefined,
    food: parts.food,
  };
}

function trainingOf(
  start: string,
  workout?: { overview: WorkoutOverview; schedule: Schedule },
): WeekReport | undefined {
  if (!workout) return undefined;
  const { overview, schedule } = workout;
  // No plan and never trained: nothing to show, and nothing is missing.
  if (!overview.plan && overview.recent_workouts.length === 0) return undefined;
  // Further back the phone does not have every workout, so it would show too few.
  return start < firstWeek(overview, schedule.today) && start < weekStart(schedule.today)
    ? undefined
    : weekReport(overview, schedule, start);
}

function waterOf(water: NonNullable<ReviewWeek['water']>, dates: string[], last: string) {
  const known = new Map(water.days.map((day) => [day.local_date, day.filled_count]));
  return {
    goal: water.glass_count,
    days: dates.map((date) => ({ date, count: date > last ? null : known.get(date) })),
    total: water.days.reduce((sum, day) => sum + day.filled_count, 0),
    logged: water.days.length,
  };
}

function focusOf(focus: NonNullable<ReviewWeek['focus']>, dates: string[]): FocusWeek {
  const known = new Map(focus.days.map((day) => [day.local_date, day.focused_seconds]));
  return {
    days: dates.map((date) => ({ date, seconds: known.get(date) ?? 0 })),
    seconds: focus.days.reduce((sum, day) => sum + day.focused_seconds, 0),
    top: focus.top ? { title: focus.top.title, seconds: focus.top.focused_seconds } : undefined,
  };
}

/** Finished tasks and finished workouts: the number in the middle of the sun. */
export const countFinished = (facts: Facts) =>
  facts.finished.length + (facts.training?.workouts.length ?? 0);
export const finishedOn = (facts: Facts, date: string) =>
  facts.finished.filter((one) => one.date === date);
export const workoutsOn = (facts: Facts, date: string) =>
  facts.training?.workouts.filter((one) => one.local_date === date) ?? [];

/** How many days of the week say anything at all. */
export function knownDays(facts: Facts): number {
  return facts.dates.filter(
    (date) =>
      finishedOn(facts, date).length > 0 ||
      workoutsOn(facts, date).length > 0 ||
      facts.water?.days.some((day) => day.date === date && day.count) ||
      facts.focus?.days.some((day) => day.date === date && day.seconds > 0) ||
      facts.food?.entries.some((entry) => entry.local_date === date),
  ).length;
}
/** Too little to say anything about. */
export const isQuiet = (facts: Facts) => countFinished(facts) < 3 && knownDays(facts) < 4;
export const isEmpty = (facts: Facts) =>
  knownDays(facts) === 0 && facts.open.length === 0 && facts.putOff.length === 0;
