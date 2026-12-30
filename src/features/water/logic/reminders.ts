import type { ReminderRange, ReminderRequest, ReminderType } from '@/lib/reminders';
import { wallTimeCandidates } from '@/features/today/presentation';
import { GLASS_COUNT } from '../types';
import { glassesDue } from './words';

/**
 * The person turns it on, and the three times are fixed and explained beside the switch. The engine
 * refuses `pos` types, so with one of those nothing would ever ring.
 */
export const WATER_REMINDER_TYPE: ReminderType = {
  id: 'water.nudge',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Water',
};

/** At most three a day, and none late in the evening. */
const nudges = [
  { hour: 11, body: 'A cool glass would feel good now.' },
  { hour: 14, body: 'Halfway through the day. Time for a sip.' },
  { hour: 17, body: 'A glass now keeps you fresh for the evening.' },
] as const;

/**
 * Today and tomorrow only. Someone who stops opening POS stops hearing about water, and the phone
 * keeps its few waiting places for plans.
 */
const DAYS_AHEAD = 2;

export const waterReminderRange = (now: number): ReminderRange => ({
  from: new Date(now).toISOString(),
  to: new Date(now + (DAYS_AHEAD + 1) * 86_400_000).toISOString(),
});

const nextDate = (date: string, days: number) =>
  new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Pure. A nudge is planned only for a time when this many glasses would be behind. Every glass
 * plans them again, so someone who keeps up hears nothing.
 */
export function waterReminders(
  today: { local_date: string; count: number },
  zone: string,
  now: number,
  /** True for a minute of the day at which the person sleeps. */
  asleep: (minute: number) => boolean = () => false,
): ReminderRequest[] {
  return Array.from({ length: DAYS_AHEAD }, (_, offset) => offset).flatMap((offset) => {
    const date = nextDate(today.local_date, offset);
    const count = offset === 0 ? today.count : 0;
    return nudges.flatMap(({ hour, body }) => {
      if (asleep(hour * 60)) return [];
      if (count >= GLASS_COUNT || count >= glassesDue(hour * 60)) return [];
      const instant = wallTimeCandidates(date, `${hour}:00`, zone)[0];
      if (!instant || Date.parse(instant) <= now) return [];
      return [
        {
          typeId: WATER_REMINDER_TYPE.id,
          entityId: `${date}.${hour}`,
          trigger: { kind: 'at', instant: new Date(instant).toISOString() },
          title: 'Time for water',
          body,
          privateBody: 'A small reminder from POS.',
          target: { screen: 'today' },
        } satisfies ReminderRequest,
      ];
    });
  });
}
