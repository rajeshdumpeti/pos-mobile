import type { RestFeeling, WorkoutOverview } from '../types';
import { nextStep } from './coach';
import { dayName, isoWeekday, weekdayName } from './dates';
import { isSore, missedDay, restNoteOn } from './days';
import { plannedAs } from './records';
import type { Schedule } from './schedule';
import type { Training } from './training';
import { goingLine, sessionLine, setLabel } from './words';

/** What the coach on Today can say about training. One thing at a time, and only what is true. */
export type TrainingToday =
  | { kind: 'going'; name: string; line: string }
  | { kind: 'planned'; date: string; name: string; line: string; note: string }
  | { kind: 'missed'; date: string; day: string; name: string }
  | { kind: 'done'; id: string; name: string; finishedAt: number; note: string }
  | { kind: 'rest'; feeling: RestFeeling | null; next?: string };

export function trainingToday(
  overview: WorkoutOverview,
  schedule: Schedule,
  training: Training | null,
): TrainingToday | undefined {
  const { today, plan } = schedule;
  if (training) return { kind: 'going', name: training.name, line: goingLine(training) };
  const session = schedule.sessionOn(today);
  if (session)
    return {
      kind: 'planned',
      date: today,
      name: session.name,
      line: sessionLine(session),
      note: plannedNote(overview, schedule),
    };
  const nextDay = schedule.nextTrainingDay(today);
  const nextSession = nextDay && schedule.sessionOn(nextDay);
  const next = nextSession ? `Next: ${nextSession.name}, ${dayName(nextDay, today)}.` : undefined;
  const done = schedule.workoutsOn(today).at(0);
  if (done) {
    const unit = plan?.weight_unit ?? 'kg';
    const up = done.entries.filter(
      (entry) =>
        entry.sets.some((set) => set.amount !== null) &&
        nextStep(plannedAs(entry, overview), overview, today, unit).goesUp,
    ).length;
    return {
      kind: 'done',
      id: done.id,
      name: done.name,
      finishedAt: Date.parse(done.finished_at),
      note: [
        up
          ? `${up} ${up === 1 ? 'exercise goes' : 'exercises go'} up next time.`
          : 'Same again next time.',
        next,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }
  const missed = missedDay(schedule);
  if (missed && schedule.turn)
    return {
      kind: 'missed',
      date: missed,
      day: weekdayName(isoWeekday(missed)),
      name: schedule.turn.name,
    };
  if (!plan) return undefined;
  return { kind: 'rest', feeling: restNoteOn(overview, today)?.feeling ?? null, next };
}

/** Very sore: go lighter. Something goes up: which one. Otherwise plain words. */
function plannedNote(overview: WorkoutOverview, schedule: Schedule): string {
  const { today, plan } = schedule;
  if (isSore(overview, today)) return 'You felt very sore, so go lighter if you need.';
  const unit = plan?.weight_unit ?? 'kg';
  const steps = schedule
    .sessionOn(today)!
    .exercises.map((exercise) => ({ exercise, step: nextStep(exercise, overview, today, unit) }));
  const up = steps.find(({ step }) => step.goesUp);
  if (up) {
    const { step, exercise } = up;
    const numbers = { ...step, distanceMeters: null };
    return `${exercise.exercise_name} goes up: ${setLabel(exercise.measure, numbers, unit)}.`;
  }
  return steps.some(({ step }) => step.last)
    ? 'Same as last time.'
    : 'First time, so we start light.';
}
