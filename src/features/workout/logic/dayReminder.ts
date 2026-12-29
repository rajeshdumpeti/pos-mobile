import type { ReminderRange, ReminderRequest, ReminderType } from '@/lib/reminders';
import { wallTimeCandidates } from '@/features/today/presentation';
import { addDays } from './dates';
import { aboutMinutes } from './draft';
import type { Schedule } from './schedule';

/** The person turned it on and chose the time. */
export const TRAINING_REMINDER_TYPE: ReminderType = {
  id: 'workout.day',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Training days',
};
/** One week. Someone who stops opening POS stops hearing about training. */
const DAYS_AHEAD = 7;

export const trainingReminderRange = (now: number): ReminderRange => ({
  from: new Date(now).toISOString(),
  to: new Date(now + (DAYS_AHEAD + 1) * 86_400_000).toISOString(),
});

export type ReminderChoice = {
  on: boolean;
  /** "17:30" on the phone's clock. */
  time: string;
  /** Show the workout's name. Without it others only see that POS has a reminder. */
  names: boolean;
};

/**
 * Pure. One message on each training day that is still open, never more. A time that was said for one
 * day counts for that day, also when the reminder for all days is off. Only the next one says
 * which workout it is: after a day that did not happen, the later ones would name the wrong one.
 */
export function trainingReminders(
  schedule: Schedule,
  choice: ReminderChoice,
  now: number,
  /** Someone who is training right now needs no reminder today. */
  going = false,
): ReminderRequest[] {
  const { today, zone } = schedule;
  const open = Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index)).flatMap(
    (date) => {
      const session = schedule.sessionOn(date);
      return session ? [{ date, session }] : [];
    },
  );
  return open.flatMap(({ date, session }, index) => {
    const time = schedule.setupOn(date)?.start_time ?? (choice.on ? choice.time : undefined);
    const instant = time && wallTimeCandidates(date, time, zone)[0];
    if (!instant || Date.parse(instant) <= now || (going && date === today)) return [];
    const minutes = aboutMinutes(
      session.exercises.map((item) => ({
        measure: item.measure,
        sets: item.set_count,
        target: item.target_amount,
      })),
    );
    const words = !choice.names
      ? { title: 'POS reminder', body: 'Open the app to see it.' }
      : index === 0
        ? {
            title: `${session.name} today`,
            body: `About ${minutes} min. Your numbers are ready.`,
          }
        : { title: 'Training day', body: 'Your next workout is ready.' };
    return [
      {
        typeId: TRAINING_REMINDER_TYPE.id,
        entityId: date,
        trigger: { kind: 'at', instant: new Date(instant).toISOString() },
        ...words,
        privateBody: 'Open the app to see it.',
        target: { screen: 'training' },
      } satisfies ReminderRequest,
    ];
  });
}
