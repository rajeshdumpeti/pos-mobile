import type { ReminderRange, ReminderRequest, ReminderType } from '@/lib/reminders';
import { wallTimeCandidates } from '@/features/today/presentation';
import type { Program } from '../types';
import { addDays, isoWeekday, targetInWeek, targetLabel } from './format';

/** Pure. A habit at the time its owner chose, and one check-in a day. */
export const HABIT_REMINDER_TYPE: ReminderType = {
  id: 'programs.habit',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Program habits',
};
export const CHECK_IN_REMINDER_TYPE: ReminderType = {
  id: 'programs.check_in',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Program check-in',
};

/**
 * iPhone keeps a limited number of waiting reminders and Plan uses them too. Habits are set 3
 * days ahead (at most 30) and the check-in 7 days ahead. Opening POS sets the next ones.
 */
export const HABIT_DAYS_AHEAD = 3;
export const CHECK_IN_DAYS_AHEAD = 7;

export type ProgramReminders = { habits: ReminderRequest[]; checkIns: ReminderRequest[] };

export function reminderRange(now: number): ReminderRange {
  return {
    from: new Date(now).toISOString(),
    to: new Date(now + (CHECK_IN_DAYS_AHEAD + 1) * 86_400_000).toISOString(),
  };
}

export function programReminders(
  program: Program | null,
  zone: string,
  now: number,
): ProgramReminders {
  const habits: ReminderRequest[] = [];
  const checkIns: ReminderRequest[] = [];
  if (!program || (program.status !== 'active' && program.status !== 'upcoming'))
    return { habits, checkIns };
  const instantOf = (date: string, clock: string) => {
    const instant = wallTimeCandidates(date, clock, zone)[0];
    return instant && Date.parse(instant) > now ? new Date(instant).toISOString() : undefined;
  };
  const today = program.loggable_days.find((day) => day.is_today);
  for (let offset = 0; offset < CHECK_IN_DAYS_AHEAD; offset += 1) {
    const date = addDays(program.local_date, offset);
    if (date < program.start_date || date > program.end_date) continue;
    if (offset < HABIT_DAYS_AHEAD) {
      const week = Math.floor(daysFrom(program.start_date, date) / 7) + 1;
      for (const habit of program.habits) {
        if (!habit.reminder_time || !habit.weekdays.includes(isoWeekday(date))) continue;
        const entry = offset === 0 && today?.entries.find((item) => item.habit_id === habit.id);
        if (entry && entry.is_done !== null) continue;
        const instant = instantOf(date, habit.reminder_time);
        if (!instant) continue;
        const target = targetInWeek(habit.targets, week) && targetLabel(habit, week);
        habits.push({
          typeId: HABIT_REMINDER_TYPE.id,
          entityId: `${habit.id}.${date}`,
          trigger: { kind: 'at', instant },
          title: habit.name,
          body: target ? `${target}. Tap to mark it done.` : 'Tap to mark it done.',
          privateBody: 'A habit in your program is due.',
          target: { screen: 'program' },
        });
      }
    }
    if (program.check_in_time && !(offset === 0 && today?.checked_in_at)) {
      const instant = instantOf(date, program.check_in_time);
      if (instant)
        checkIns.push({
          typeId: CHECK_IN_REMINDER_TYPE.id,
          entityId: date,
          trigger: { kind: 'at', instant },
          title: 'How was your day?',
          body: 'Take a minute to check in.',
          privateBody: 'Take a minute to check in.',
          target: { screen: 'program' },
        });
    }
  }
  return { habits, checkIns };
}

const daysFrom = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
