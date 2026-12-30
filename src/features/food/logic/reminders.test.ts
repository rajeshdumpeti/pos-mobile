import { addDays } from '@/features/workout/logic/dates';
import { TODAY, entryFixture, settingsFixture } from '../testFixtures';
import type { FoodEntry } from '../types';
import {
  foodReminders,
  foodReminderWords,
  reminderMinute,
  type FoodReminderTime,
} from './reminders';

const settings = settingsFixture();
const NOON = Date.parse(`${TODAY}T12:00:00Z`);
const plan = (
  entries: FoodEntry[],
  time: FoodReminderTime = 'dinner',
  now = NOON,
  asleep?: (minute: number) => boolean,
) =>
  foodReminders({ entries, settings, today: TODAY }, time, 'UTC', now, asleep).map(({ trigger }) =>
    trigger.kind === 'at' ? trigger.instant.slice(0, 16) : '',
  );
const tomorrow = addDays(TODAY, 1);

describe('before dinner', () => {
  test('one a day, today and tomorrow, an hour before a usual dinner', () => {
    expect(plan([])).toEqual([`${TODAY}T18:00`, `${tomorrow}T18:00`]);
    expect(plan([entryFixture(1, 'egg')])).toHaveLength(2);
  });
  test('it is taken back when enough protein is there, or dinner was eaten', () => {
    expect(plan([entryFixture(1, 'egg', 'lunch', { quantity: 40 })])).toEqual([
      `${tomorrow}T18:00`,
    ]);
    expect(plan([entryFixture(1, 'egg', 'dinner', { eaten_minute: 1050 })])).toEqual([
      `${tomorrow}T18:00`,
    ]);
  });
  test('never for a time that is over, and never while asleep', () => {
    expect(plan([], 'dinner', Date.parse(`${TODAY}T18:30:00Z`))).toEqual([`${tomorrow}T18:00`]);
    expect(plan([], 'dinner', NOON, () => true)).toEqual([]);
  });
});

test('after lunch: only on a day without any food', () => {
  expect(plan([], 'lunch')).toEqual([`${TODAY}T14:00`, `${tomorrow}T14:00`]);
  expect(plan([entryFixture(1, 'egg')], 'lunch')).toEqual([`${tomorrow}T14:00`]);
});

test('the time is learned from three days, inside sane hours', () => {
  const dinners = (minute: number, days: number) =>
    Array.from({ length: days }, (_, index) =>
      entryFixture(index + 1, 'egg', 'dinner', {
        local_date: addDays(TODAY, -index - 1),
        eaten_minute: minute,
      }),
    );
  expect(reminderMinute(dinners(1230, 2), 'dinner')).toBe(1080);
  expect(reminderMinute(dinners(1230, 3), 'dinner')).toBe(1170);
  expect(reminderMinute(dinners(1430, 3), 'dinner')).toBe(1230);
});

test('the lock screen never shows a number', () => {
  for (const { title, body } of Object.values(foodReminderWords))
    expect(`${title} ${body}`).not.toMatch(/\d|gram|calorie/i);
});
