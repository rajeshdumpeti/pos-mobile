import type { DayChange, WorkoutOverview } from '../types';
import { addDays, dayName, isoWeekday, weekdayName } from './dates';
import { isFromPlan, type Schedule } from './schedule';

/** "Friday didn't happen" is asked for less than a week. Missed days never pile up. */
const ASK_DAYS = 6;

/**
 * The last training day that passed without a workout and without an answer. Asked only when today
 * is free: on a training day the open workout simply comes next, so there is nothing to decide.
 */
export function missedDay(schedule: Schedule): string | undefined {
  const { today } = schedule;
  if (!schedule.turn || schedule.sessionOn(today) || schedule.workoutsOn(today).length > 0)
    return undefined;
  for (let back = 1; back <= ASK_DAYS; back += 1) {
    const date = addDays(today, -back);
    // The plan went on since then, or the person already decided something.
    if (schedule.workoutsOn(date).some(isFromPlan)) return undefined;
    const choice = schedule.choiceOn(date)?.choice;
    if (choice && choice !== 'added') return undefined;
    if (schedule.stateOf(date) === 'missed') return date;
  }
  return undefined;
}

export type DayOption = {
  key: 'today' | 'tomorrow' | 'next' | 'skip';
  title: string;
  line?: string;
  changes: DayChange[];
  /** What is said afterwards, next to Undo. */
  said: string;
};

/** What can happen with a workout that does not fit its day. Never a word of blame. */
export function dayOptions(schedule: Schedule, date: string): DayOption[] {
  const { today, turn } = schedule;
  if (!turn) return [];
  // Another workout was chosen for today. Skipping would leave out the wrong one.
  const other = (schedule.sessionOn(date)?.id ?? turn.id) !== turn.id;
  const missed = date < today;
  const tomorrow = addDays(today, 1);
  const away: DayChange = { local_date: date, choice: 'moved' };
  const next = schedule.nextTrainingDay(today);
  const options: DayOption[] = [];
  if (missed)
    options.push({
      key: 'today',
      title: 'Do it today',
      changes: [away, { local_date: today, choice: 'added' }],
      said: `${turn.name} is on for today`,
    });
  else if (next !== tomorrow)
    options.push({
      key: 'tomorrow',
      title: 'Move it to tomorrow',
      changes: [away, { local_date: tomorrow, choice: 'added' }],
      said: 'Moved to tomorrow',
    });
  if (next)
    options.push({
      key: 'next',
      title: next === tomorrow ? 'Do it tomorrow' : `Do it on ${dayName(next, today)}`,
      line: 'The next workouts move with it',
      changes: [away],
      said: `Moved to ${dayName(next, today)}`,
    });
  if (!other)
    options.push({
      key: 'skip',
      title: 'Skip it this time',
      line: 'Your plan goes on with the next one',
      changes: [{ local_date: date, choice: 'skipped', plan_session_id: turn.id }],
      said: `${turn.name} skipped`,
    });
  return options;
}

/** The changes that bring back what was there before. */
export const undoChanges = (schedule: Schedule, changes: readonly DayChange[]): DayChange[] =>
  changes.map(({ local_date }) => {
    const before = schedule.choiceOn(local_date);
    // A skip of a session that is gone from the plan can't be made again.
    const lost = before?.choice === 'skipped' && !before.plan_session_id;
    return {
      local_date,
      choice: before && !lost ? before.choice : null,
      ...(before?.choice === 'skipped' && !lost && { plan_session_id: before.plan_session_id }),
    };
  });

export const missedWords = (schedule: Schedule, date: string) => ({
  label: 'Coach',
  headline: `${weekdayName(isoWeekday(date))} didn’t happen`,
  reason: `That’s okay. What do you want to do with ${schedule.turn?.name ?? 'it'}?`,
});

/** How the body felt on that day, if the person said it. */
export const restNoteOn = (overview: Pick<WorkoutOverview, 'rest_notes'>, date: string) =>
  overview.rest_notes.find((note) => note.local_date === date);
/** Today or yesterday. */
export const isSore = (overview: Pick<WorkoutOverview, 'rest_notes'>, today: string) =>
  [today, addDays(today, -1)].some((date) => restNoteOn(overview, date)?.feeling === 'very_sore');
