import type {
  Measure,
  PlanExercise,
  PlanSession,
  WeightUnit,
  WorkoutEntry,
  WorkoutOverview,
} from '../types';
import type { NextStep } from './coach';
import { nextStep } from './coach';
import { addDays, dayName, listWords, weekdayName } from './dates';
import { restNoteOn } from './days';
import { aboutMinutes, type ExerciseDraft } from './draft';
import type { Schedule } from './schedule';
import { counts, type Training } from './training';
import {
  amountLabel,
  amountSpoken,
  amountWord,
  distanceLabel,
  loadLabel,
  shownLoad,
} from './units';

export const countOf = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

type Sized = Pick<ExerciseDraft, 'measure' | 'sets' | 'target'>;
const sized = (exercise: PlanExercise): Sized => ({
  measure: exercise.measure,
  sets: exercise.set_count,
  target: exercise.target_amount,
});
export const sizeLine = (exercises: readonly Sized[]) =>
  exercises.length === 0
    ? 'No exercises yet'
    : `${countOf(exercises.length, 'exercise')}, about ${aboutMinutes(exercises)} min`;
export const sessionLine = (session: PlanSession) => sizeLine(session.exercises.map(sized));

/** "3 × 12 reps", and for one block of time only "15 min". */
export const setsLabel = ({ measure, sets, target }: Sized) =>
  measure === 'minutes' && sets === 1
    ? amountLabel(measure, target)
    : `${sets} × ${amountLabel(measure, target)}`;
export const setsSpoken = ({ measure, sets, target }: Sized) =>
  `${countOf(sets, 'set')} of ${amountSpoken(measure, target)}`;
const unitSpoken = { kg: 'kilograms', lb: 'pounds' } as const;
export const loadSpoken = (grams: number, unit: WeightUnit) =>
  `${shownLoad(grams, unit)} ${unitSpoken[unit]}`;

/** Why these days: said about the days that are really chosen. */
export function daysCoach(weekdays: readonly number[]): { headline: string; reason: string } {
  if (weekdays.length === 0)
    return { headline: 'Pick your days', reason: 'Even one day a week is a start.' };
  const touching = weekdays.some((day) => weekdays.includes((day % 7) + 1));
  return {
    headline: `${countOf(weekdays.length, 'day')}: ${listWords(weekdays.map(weekdayName))}`,
    reason:
      weekdays.length === 7
        ? 'That is every day. You can take a rest day whenever you need one.'
        : touching
          ? 'Some days touch. Different workouts next to each other give your muscles time.'
          : 'Rest between your days, so your muscles can recover.',
  };
}

const nextLine = (schedule: Schedule) => {
  const day = schedule.nextTrainingDay(schedule.today);
  const session = day ? schedule.sessionOn(day) : undefined;
  return day && session ? `Next: ${session.name}, ${dayName(day, schedule.today)}.` : undefined;
};

/** One line about a workout that is going on, for the rows outside the gym screen. */
export function goingLine(training: Training): string {
  const { done, all } = counts(training);
  return all ? `${done} of ${countOf(all, 'set')} done` : 'No exercises yet';
}

/** The coach's first words of the day. Only what the plan and the history really say. */
export function todayCoach(
  overview: WorkoutOverview,
  schedule: Schedule,
): { label: string; headline: string; reason: string } {
  const { today, plan } = schedule;
  const unit = plan?.weight_unit ?? 'kg';
  const done = schedule.workoutsOn(today).at(0);
  const next = nextLine(schedule);
  const session = schedule.sessionOn(today);
  if (session) {
    const steps = session.exercises.map((item) => nextStep(item, overview, today, unit));
    const up = steps.filter((step) => step.goesUp).length;
    const known = steps.some((step) => step.last);
    const sore = [today, addDays(today, -1)].some(
      (date) => restNoteOn(overview, date)?.feeling === 'very_sore',
    );
    return {
      label: 'Today',
      headline: session.name,
      reason: `${sessionLine(session)}. ${
        sore
          ? 'You felt very sore, so go lighter if you need.'
          : up
            ? `${up} of them ${up === 1 ? 'goes' : 'go'} up a little.`
            : known
              ? 'Same as last time.'
              : 'We start light and find your weights.'
      }`,
    };
  }
  if (done)
    return {
      label: 'Done for today',
      headline: `${done.name} is done`,
      reason: next ?? 'Rest well.',
    };
  return {
    label: 'Rest day',
    headline: 'Rest today',
    reason: next ? `Your body recovers today. ${next}` : 'Your body recovers today.',
  };
}

/** The line on the Workout card in Life. */
export function lifeLine(schedule: Schedule): string {
  if (!schedule.plan) return 'Set up your training, one minute';
  const session = schedule.sessionOn(schedule.today);
  if (session) return `Today: ${session.name}`;
  const next = nextLine(schedule);
  if (schedule.workoutsOn(schedule.today).length)
    return ['Done today.', next].filter(Boolean).join(' ');
  return ['Rest today.', next].filter(Boolean).join(' ');
}

/** One planned exercise: what to do, how heavy, and what happened last time. */
export function plannedRow(exercise: PlanExercise, step: NextStep, unit: WeightUnit) {
  const now = { ...sized(exercise), target: step.amount };
  const load = step.loadGrams;
  const loaded = exercise.measure === 'load_reps' && load !== null && load > 0;
  const last = step.last
    ? `Last: ${setsLine(step.last.entry.sets, exercise.measure, unit)}`
    : 'First time';
  return {
    title: exercise.exercise_name,
    line: last,
    value: loaded ? loadLabel(load, unit) : setsLabel(now),
    valueLine: loaded ? setsLabel(now) : undefined,
    spoken: [
      exercise.exercise_name,
      setsSpoken(now),
      loaded ? loadSpoken(load, unit) : undefined,
      last,
    ]
      .filter(Boolean)
      .join(', '),
  };
}

/** After a workout: what was done, and what comes next time with the reason. */
export function nextRow(entry: WorkoutEntry, step: NextStep, unit: WeightUnit) {
  const { measure } = entry;
  const loaded = measure === 'load_reps' && step.loadGrams !== null && step.loadGrams > 0;
  const amount = amountLabel(measure, step.amount);
  return {
    title: entry.exercise_name,
    line: `You did ${setsLine(entry.sets, measure, unit)}\n${step.why}`,
    value: loaded ? loadLabel(step.loadGrams!, unit) : amount,
    valueLine: loaded ? amount : undefined,
    icon: step.goesUp ? ('chevUp' as const) : ('check' as const),
    tone: 'success' as const,
    spoken: `${entry.exercise_name}. Next time ${
      loaded ? `${loadSpoken(step.loadGrams!, unit)}, ` : ''
    }${amountSpoken(measure, step.amount)}. ${step.why}`,
  };
}

type Amounts = { amount: number; loadGrams: number | null; distanceMeters: number | null };
/** One set as people say it: "40 kg × 12", "30 sec", "15 min, 3 km". */
export function setLabel(measure: Measure, set: Amounts, unit: WeightUnit): string {
  if (measure === 'load_reps' && set.loadGrams)
    return `${loadLabel(set.loadGrams, unit)} × ${set.amount}`;
  const amount = amountLabel(measure, set.amount);
  return set.distanceMeters ? `${amount}, ${distanceLabel(set.distanceMeters, unit)}` : amount;
}
export function setSpoken(measure: Measure, set: Amounts, unit: WeightUnit): string {
  const amount = amountSpoken(measure, set.amount);
  if (measure === 'load_reps' && set.loadGrams)
    return `${loadSpoken(set.loadGrams, unit)}, ${amount}`;
  return set.distanceMeters ? `${amount}, ${distanceLabel(set.distanceMeters, unit)}` : amount;
}

/**
 * "40 kg × 12, 12, 10", and with different weights "40 kg × 12, 42.5 kg × 10". Sets that were not
 * done are left out, never shown as 0.
 */
export function setsLine(
  sets: readonly {
    amount: number | null;
    load_grams?: number | null;
    distance_meters?: number | null;
  }[],
  measure: Measure,
  unit: WeightUnit,
): string {
  const done = sets.filter((set) => set.amount !== null);
  if (done.length === 0) return 'Not done';
  const load = done[0]!.load_grams;
  const each = done.some(
    (set) => (measure === 'load_reps' && set.load_grams !== load) || set.distance_meters,
  );
  if (each)
    return done
      .map((set) =>
        setLabel(
          measure,
          {
            amount: set.amount!,
            loadGrams: set.load_grams ?? null,
            distanceMeters: set.distance_meters ?? null,
          },
          unit,
        ),
      )
      .join(', ');
  const amounts = done.map((set) => set.amount).join(', ');
  return measure === 'load_reps' && load
    ? `${loadLabel(load, unit)} × ${amounts}`
    : `${amounts} ${amountWord(measure, done.length === 1 ? done[0]!.amount! : 2)}`;
}
