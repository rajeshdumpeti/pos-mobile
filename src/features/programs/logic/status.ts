import type { LoggableDay, PastProgram, Program } from '../types';
import { dayAndDate, daysBetween, shortDate } from './format';

export const todayOf = (program: Program): LoggableDay | undefined =>
  program.loggable_days.find((day) => day.is_today);
export const yesterdayOf = (program: Program): LoggableDay | undefined =>
  program.loggable_days.find((day) => !day.is_today);

export function startsIn(program: Program): string {
  const days = daysBetween(program.local_date, program.start_date);
  return days === 1 ? 'Starts tomorrow' : `Starts ${dayAndDate(program.start_date)}`;
}

export const weeksCompleted = (program: Program) =>
  program.weeks.filter((week) => week.result === 'completed').length;

/** The line under the program's name on the Life and Programs cards. */
export function programLine(program: Program): string {
  switch (program.status) {
    case 'upcoming':
      return startsIn(program);
    case 'paused':
      return 'Paused';
    case 'finished':
      return `Finished · ${weeksCompleted(program)} of ${program.length_weeks} weeks completed`;
    case 'ended':
      return `Ended ${shortDate(program.ended_on ?? program.end_date)}`;
    default:
      return `Week ${program.current_week.number} of ${program.length_weeks}`;
  }
}

export function pastLine(past: PastProgram): string {
  const span = `${shortDate(past.start_date)} to ${shortDate(past.ended_on ?? past.end_date)}`;
  return `${span} · ${past.weeks_completed} of ${past.length_weeks} weeks completed`;
}
