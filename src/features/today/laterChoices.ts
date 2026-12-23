import { shiftDate } from '@/features/plan/calendar';
import { ceilTo, isoOf, MINUTE_MS } from '@/features/plan/freeTime';
import { friendlyTime, wallClock, wallTimeCandidates } from './presentation';
import { localDate, minutesInZone, timestampInZone } from './time';

/** "In 1 hour" rounds up to this many minutes. */
export const LATER_ROUND_MINUTES = 5;
/** "This evening" and the minute it stops being offered (5:00 PM). */
export const EVENING_CLOCK = '18:00';
export const EVENING_HIDDEN_FROM_MINUTE = 17 * 60;

export type LaterChoice = {
  key: 'hour' | 'evening' | 'tomorrow';
  label: string;
  /** The time it gives, for display. Empty for a task with no time moved to tomorrow. */
  display: string;
  /** What to save. Undefined when the time does not exist (or happens twice): open Edit item. */
  change?: { date: string; start: string | null; end: string | null };
};

export type LaterTask = {
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  timezone: string;
};

const clockLabel = (clock: string) => {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
};

/** The task's own length in milliseconds, or undefined when it has no end time. */
function lengthOf(task: LaterTask): number | undefined {
  if (!task.scheduled_start_at || !task.scheduled_end_at) return undefined;
  const length = Date.parse(task.scheduled_end_at) - Date.parse(task.scheduled_start_at);
  return length > 0 ? length : undefined;
}

const stamp = (ms: number, zone: string) => timestampInZone(isoOf(ms), zone);

/** The values a move to `startMs` saves. The length is kept when the task has an end time. */
function moveTo(task: LaterTask, startMs: number, date: string) {
  const length = lengthOf(task);
  return {
    date,
    start: stamp(startMs, task.timezone),
    end: length ? stamp(startMs + length, task.timezone) : null,
  };
}

/**
 * The three quick choices of "Do it later" ("Pick a time" is separate). "In 1 hour" is from now,
 * rounded up to 5 minutes, and is hidden if it would pass midnight. "This evening" is 6:00 PM,
 * hidden from 5:00 PM. "Tomorrow" keeps the same wall-clock time, or no time. A time that does
 * not exist, or happens twice, because of a clock change has no `change`: the sheet then opens
 * Edit item instead of guessing.
 */
export function laterChoices(task: LaterTask, now: Date): LaterChoice[] {
  const zone = task.timezone;
  const today = localDate(now, zone);
  const choices: LaterChoice[] = [];

  const hourMs = ceilTo(now.getTime() + 60 * MINUTE_MS, LATER_ROUND_MINUTES);
  if (localDate(new Date(hourMs), zone) === today)
    choices.push({
      key: 'hour',
      label: 'In 1 hour',
      display: friendlyTime(isoOf(hourMs), zone),
      change: moveTo(task, hourMs, today),
    });

  if (minutesInZone(now, zone) < EVENING_HIDDEN_FROM_MINUTE) {
    const at = wallTimeCandidates(today, EVENING_CLOCK, zone);
    choices.push({
      key: 'evening',
      label: 'This evening',
      display: clockLabel(EVENING_CLOCK),
      change: at.length === 1 ? moveTo(task, Date.parse(at[0]!), today) : undefined,
    });
  }

  const tomorrow = shiftDate(today, 1);
  if (tomorrow) {
    if (!task.scheduled_start_at)
      choices.push({
        key: 'tomorrow',
        label: 'Tomorrow',
        display: '',
        change: { date: tomorrow, start: null, end: null },
      });
    else {
      const clock = wallClock(new Date(task.scheduled_start_at), zone);
      const at = wallTimeCandidates(tomorrow, clock, zone);
      choices.push({
        key: 'tomorrow',
        label: 'Tomorrow',
        display: clockLabel(clock),
        change: at.length === 1 ? moveTo(task, Date.parse(at[0]!), tomorrow) : undefined,
      });
    }
  }
  return choices;
}
