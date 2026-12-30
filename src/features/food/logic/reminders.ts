import type { ReminderRange, ReminderRequest, ReminderType } from '@/lib/reminders';
import { wallTimeCandidates } from '@/features/today/presentation';
import { timeOf } from '@/features/workout/logic/clock';
import { addDays } from '@/features/workout/logic/dates';
import type { FoodEntry, FoodSettings, Meal } from '../types';
import { ofDay } from './day';
import { foodToday } from './today';

/** The person turns it on. The engine refuses `pos` types, so with one of those nothing would ring. */
export const FOOD_REMINDER_TYPE: ReminderType = {
  id: 'food.day',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Food',
};

/** One of the two, so there is never more than one a day. */
export type FoodReminderTime = 'dinner' | 'lunch';
/** No grams, no calories, no foods: anybody can read a lock screen. */
export const foodReminderWords = {
  dinner: {
    option: 'Before dinner',
    when: 'Once, before dinner, while protein is left',
    title: 'Dinner is coming up',
    body: 'Dinner is a good moment for protein.',
  },
  lunch: {
    option: 'After lunch',
    when: 'Once, after lunch, when nothing is logged',
    title: 'What did you have for lunch?',
    body: 'One sentence is enough.',
  },
} as const satisfies Record<FoodReminderTime, object>;
export const FOOD_REMINDER_HIDDEN = 'A small reminder from POS.';

/** Someone who stops opening POS stops hearing about food. */
const DAYS_AHEAD = 2;
export const foodReminderRange = (now: number): ReminderRange => ({
  from: new Date(now).toISOString(),
  to: new Date(now + (DAYS_AHEAD + 1) * 86_400_000).toISOString(),
});

const HOUR = 60;
/** Before POS knows somebody's usual time, and how early and late a message may be. */
const plans: Record<
  FoodReminderTime,
  { meal: Meal; usual: number; shift: number; from: number; to: number }
> = {
  dinner: { meal: 'dinner', usual: 19 * HOUR, shift: -HOUR, from: 16 * HOUR, to: 20.5 * HOUR },
  lunch: { meal: 'lunch', usual: 13 * HOUR, shift: HOUR, from: 12.5 * HOUR, to: 16 * HOUR },
};
const ENOUGH_DAYS = 3;

/** An hour before the usual dinner, or after the usual lunch, learned from the last two weeks. */
export function reminderMinute(entries: readonly FoodEntry[], time: FoodReminderTime): number {
  const { meal, usual, shift, from, to } = plans[time];
  const first = new Map<string, number>();
  for (const entry of entries)
    if (entry.meal === meal)
      first.set(
        entry.local_date,
        Math.min(first.get(entry.local_date) ?? Infinity, entry.eaten_minute),
      );
  const minutes = [...first.values()].sort((a, b) => a - b);
  const middle = minutes.length >= ENOUGH_DAYS ? minutes[Math.floor(minutes.length / 2)]! : usual;
  return Math.min(to, Math.max(from, Math.round((middle + shift) / 5) * 5));
}

/**
 * Pure, and planned again after every food. Before dinner: only while protein is left and there is
 * no dinner yet. After lunch: only on a day without any food. Tomorrow is not known yet, so it is
 * planned and taken back when it is not needed.
 */
export function foodReminders(
  {
    entries,
    settings,
    today,
  }: { entries: readonly FoodEntry[]; settings: FoodSettings; today: string },
  time: FoodReminderTime,
  zone: string,
  now: number,
  /** True for a minute of the day at which the person sleeps. */
  asleep: (minute: number) => boolean = () => false,
): ReminderRequest[] {
  const minute = reminderMinute(entries, time);
  if (asleep(minute)) return [];
  const eaten = ofDay(entries, today);
  const isNeededToday = !eaten.length
    ? true
    : time === 'dinner' &&
      !eaten.some((entry) => entry.meal === 'dinner') &&
      Boolean(foodToday({ entries, settings, today, minute }).left);
  const { title, body } = foodReminderWords[time];
  return Array.from({ length: DAYS_AHEAD }, (_, offset) => offset).flatMap((offset) => {
    if (offset === 0 && !isNeededToday) return [];
    const date = addDays(today, offset);
    const instant = wallTimeCandidates(date, timeOf(minute), zone)[0];
    if (!instant || Date.parse(instant) <= now) return [];
    return [
      {
        typeId: FOOD_REMINDER_TYPE.id,
        entityId: date,
        trigger: { kind: 'at', instant: new Date(instant).toISOString() },
        title,
        body,
        privateBody: FOOD_REMINDER_HIDDEN,
        target: { screen: 'food' },
      } satisfies ReminderRequest,
    ];
  });
}
