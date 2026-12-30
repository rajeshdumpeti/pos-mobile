import fs from 'node:fs';
import path from 'node:path';
import { ApiError } from '@/api';
import { focusReminders } from '@/features/focus/logic/reminders';
import { itemReminderRequest } from '@/features/plan/reminders';
import { morningReminderRequest } from '@/features/today/reminders';
import { foodReminders, foodReminderWords } from '@/features/food/logic/reminders';
import { settingsFixture } from '@/features/food/testFixtures';
import { waterReminders } from '@/features/water/logic/reminders';
import { licenses } from '../data/licenses';
import { forgetAccountOnPhone } from '../data/forgetPhone';
import { kinds, kindsLine } from './kinds';
import { mailLink } from './mail';
import { PASSWORD_MIN, passwordMistake, problemOf } from './problem';
import { goneTiles } from './tiles';

const NOW = Date.parse('2027-01-18T12:00:00Z');
const http = (metadata: object) => new ApiError('http', 'secret words', metadata);
const kind = (id: string) => kinds.find((one) => one.id === id)!;
const words = ({ title, body, hidden }: (typeof kinds)[number]) => [title, body, hidden];

describe('what went wrong', () => {
  test('tries that are left, and the wait after too many', () => {
    const wrong = (triesLeft?: number) =>
      problemOf(http({ status: 403, code: 'password_incorrect', triesLeft })).message;
    expect(wrong(4)).toBe('This is not your password. 4 tries left.');
    expect(wrong(1)).toBe('This is not your password. 1 try left.');
    expect(wrong()).toBe('This is not your password.');
    expect(
      problemOf(
        http({ status: 429, code: 'password_tries_exceeded', retryAfterSeconds: 900 }),
        NOW,
      ),
    ).toEqual({
      kind: 'wait',
      message: 'Too many tries. Please wait 15 minutes.',
      waitUntil: NOW + 900_000,
    });
  });
  test.each([
    [new ApiError('network', 'x'), 'offline'],
    [new ApiError('timeout', 'x'), 'unsure'],
    [new ApiError('invalidResponse', 'x'), 'unsure'],
    [http({ status: 400, code: 'password_rejected' }), 'same'],
    [http({ status: 404, code: 'profile_not_enabled' }), 'off'],
    [http({ status: 503 }), 'other'],
    [new Error('secret words'), 'other'],
  ])('%s', (error, expected) => {
    const problem = problemOf(error);
    expect(problem.kind).toBe(expected);
    expect(problem.message).not.toContain('secret');
  });
  test('mistakes are found on the phone, so no try is used up', () => {
    const long = 'x'.repeat(PASSWORD_MIN);
    expect(passwordMistake('', long)?.field).toBe('current');
    expect(passwordMistake('old', 'x'.repeat(PASSWORD_MIN - 1))?.field).toBe('next');
    expect(passwordMistake(long, long)?.field).toBe('next');
    expect(passwordMistake('old', long)).toBeUndefined();
  });
});

describe('the lock screen picture says what really comes', () => {
  test('tasks', () => {
    const request = itemReminderRequest(
      {
        id: 'one',
        title: 'Call the bank',
        scheduled_start_at: '2027-01-18T14:00:00Z',
        completed_at: null,
      } as never,
      { now: NOW, zone: 'UTC', record: undefined },
    )!;
    expect([request.title, request.body, request.privateBody]).toEqual(words(kind('tasks')));
  });
  test('good morning', () => {
    const request = morningReminderRequest();
    expect([request.title, request.body, request.privateBody]).toEqual(words(kind('morning')));
  });
  test('water', () => {
    const request = waterReminders(
      { local_date: '2027-01-18', count: 0 },
      'UTC',
      Date.parse('2027-01-18T08:00:00Z'),
    )[0]!;
    expect([request.title, request.body, request.privateBody]).toEqual(words(kind('water')));
  });
  test('food, for both moments', () => {
    const at = (time: 'dinner' | 'lunch') =>
      foodReminders(
        { entries: [], settings: settingsFixture(), today: '2027-01-18' },
        time,
        'UTC',
        Date.parse('2027-01-18T08:00:00Z'),
      )[0]!;
    const { title, body, privateBody } = at('dinner');
    expect([title, body, privateBody]).toEqual(words(kind('food')));
    expect(at('lunch').title).toBe(foodReminderWords.lunch.title);
  });
  test('focus', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../../focus/logic/reminders.ts'),
      'utf8',
    );
    expect(focusReminders(null, NOW, false)).toEqual([]);
    for (const text of words(kind('focus'))) expect(source).toContain(text);
  });
  test('training', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../../workout/logic/dayReminder.ts'),
      'utf8',
    );
    expect(source).toContain(`privateBody: '${kind('training').hidden}'`);
    expect(source).toContain('min. Your numbers are ready.');
  });
  test('the line on the first page', () => {
    expect([kindsLine(5, 5), kindsLine(3, 5), kindsLine(0, 5)]).toEqual([
      'All on',
      '3 of 5',
      'Off',
    ]);
  });
});

describe('what will be gone', () => {
  const none = {
    tasks: 0,
    workouts: 0,
    water_days: 0,
    focus_minutes: 0,
    reviews: 0,
    programs: 0,
  };
  const said = (changes: object) =>
    goneTiles({ ...none, ...changes }).map(({ big, small }) => `${big} ${small}`);
  test('only what is there, with the right word', () => {
    expect(said({})).toEqual(['You name and email']);
    expect(said({ tasks: 1, workouts: 38, focus_minutes: 45, reviews: 1 })).toEqual([
      '1 task',
      '38 workouts',
      '45 min of focus',
      '1 weekly review',
      'You name and email',
    ]);
    expect(said({ focus_minutes: 570 })[0]).toBe('9 h of focus');
    // An older server does not know it.
    expect(said({ food_days: 1 })[0]).toBe('1 day of food');
    expect(goneTiles(undefined)).toHaveLength(1);
  });
});

test('a mail to us names the app and the system, and nobody', () => {
  const link = mailLink('help@example.com', 'I have an idea', '1.0.0', 'iOS 26.1');
  expect(link.startsWith('mailto:help@example.com?subject=POS%3A%20I%20have%20an%20idea&')).toBe(
    true,
  );
  expect(decodeURIComponent(link)).toContain('POS 1.0.0, iOS 26.1');
});

test('the phone forgets this account, and nothing of another one', async () => {
  const keys = [
    '@pos/workout/v1/a',
    '@pos/reminders/settings/v1/a',
    '@pos/voice-flag-cache',
    '@pos/workout/v1/b',
    '@pos/appearance-preference',
    'other/a',
  ];
  const multiRemove = jest.fn(async (_keys: readonly string[]) => undefined);
  await forgetAccountOnPhone('a', { getAllKeys: async () => keys, multiRemove } as never);
  expect(multiRemove).toHaveBeenCalledWith(keys.slice(0, 3));
  await expect(
    forgetAccountOnPhone('a', {
      getAllKeys: async () => {
        throw new Error('no storage');
      },
      multiRemove,
    } as never),
  ).resolves.toBeUndefined();
});

test('licenses name every tool, with the license it has today', () => {
  const root = path.resolve(__dirname, '../../../..');
  const read = (file: string) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  const wanted = Object.keys(read('package.json').dependencies).map((name) => ({
    name,
    license: read(`node_modules/${name}/package.json`).license.replace(' AND ', ', '),
  }));
  expect(licenses).toEqual(wanted);
});
