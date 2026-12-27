import type { LoggableDay, Program, ProgramHabit } from '../types';
import { clockLabel, clockMinutes, pointsLabel, targetInWeek } from './format';

/** When a habit is due today: its reminder, or else the time it should be done by. */
export function dueTime(habit: ProgramHabit, week: number): string | undefined {
  return habit.reminder_time ?? targetInWeek(habit.targets, week)?.time ?? undefined;
}

export type NextStep = { habit: ProgramHabit; headline: string; reason: string };

/**
 * The one best thing to do now, by a fixed rule: the soonest habit still to come today, else the
 * one worth the most. `skipped` holds what "Later" passed over. No guesses and no hidden scoring.
 */
export function nextStep(
  program: Pick<Program, 'habits' | 'current_week'>,
  day: LoggableDay,
  nowMinutes: number,
  skipped: ReadonlySet<string> = new Set(),
): NextStep | undefined {
  const week = program.current_week.number;
  const open = day.entries
    .filter((entry) => !entry.is_rest_day && entry.is_done === null)
    .flatMap((entry) => {
      const habit = program.habits.find((item) => item.id === entry.habit_id);
      return habit ? [{ habit, points: entry.points, due: dueTime(habit, week) }] : [];
    });
  if (open.length === 0) return undefined;
  const left = open.filter((item) => !skipped.has(item.habit.id));
  const pool = left.length > 0 ? left : open;
  const coming = pool
    .filter((item) => item.due && clockMinutes(item.due) >= nowMinutes)
    .sort((a, b) => clockMinutes(a.due!) - clockMinutes(b.due!));
  const chosen = coming[0] ?? [...pool].sort((a, b) => b.points - a.points)[0]!;
  const total = day.score + chosen.points;
  const byTime = !chosen.habit.reminder_time;
  return {
    habit: chosen.habit,
    headline: chosen.due
      ? `${chosen.habit.name} ${byTime ? 'by' : 'at'} ${clockLabel(chosen.due)}`
      : chosen.habit.name,
    reason: `It’s worth ${pointsLabel(chosen.points)} and takes you to ${total} today.`,
  };
}
