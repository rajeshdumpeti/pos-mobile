/** Timing policy for POS-timed reminder types. Pure: the caller supplies the local time and count. */

export const QUIET_HOURS_START = 22; // 10 PM
export const QUIET_HOURS_END = 7; // 7 AM
export const MAX_POS_REMINDERS_PER_DAY = 3;

export type PosTimingInput = {
  /** Local hour 0-23 of the moment the reminder would fire. */
  localHour: number;
  /** Local minute 0-59. Present for completeness; the quiet window is whole hours. */
  localMinute: number;
  /** POS-timed reminders already sent (or already accepted) for that local day. */
  sentToday: number;
};

export type PosTimingDecision =
  { allowed: true } | { allowed: false; reason: 'quiet_hours' | 'daily_cap' };

/** Never from 22:00 up to 06:59, and at most 3 per local day. Dropped, never delayed. */
export function evaluatePosTiming(input: PosTimingInput): PosTimingDecision {
  const { localHour, sentToday } = input;
  if (localHour >= QUIET_HOURS_START || localHour < QUIET_HOURS_END) {
    return { allowed: false, reason: 'quiet_hours' };
  }
  if (sentToday >= MAX_POS_REMINDERS_PER_DAY) return { allowed: false, reason: 'daily_cap' };
  return { allowed: true };
}
