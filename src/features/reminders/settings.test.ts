import type { ReminderType } from '@/lib/reminders';
import { FOCUS_REMINDER_TYPE } from '@/features/focus/logic/reminders';
import { ITEM_REMINDER_TYPE } from '@/features/plan/reminders';
import { MORNING_REMINDER_TYPE } from '@/features/today/reminders';
import { WATER_REMINDER_TYPE } from '@/features/water/logic/reminders';
import {
  createReminderSettings,
  createReminderSettingsReader,
  defaultReminderSettings,
} from './settings';

const KEY = '@pos/reminders/settings/v1/a';
const phone = (saved?: string) => {
  const data = new Map(saved === undefined ? [] : [[KEY, saved]]);
  return {
    data,
    getItem: jest.fn(async (key: string) => data.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => void data.set(key, value)),
  };
};
const types = [
  ITEM_REMINDER_TYPE,
  MORNING_REMINDER_TYPE,
  FOCUS_REMINDER_TYPE,
  WATER_REMINDER_TYPE,
] as ReminderType[];

beforeEach(() => {
  process.env.EXPO_PUBLIC_PROFILE_ENABLED = 'true';
});
afterEach(() => {
  delete process.env.EXPO_PUBLIC_PROFILE_ENABLED;
});

test('nothing chosen yet is the same as before Profile existed', async () => {
  const store = createReminderSettings(phone());
  expect(await store.load('a')).toEqual(defaultReminderSettings);
  const reader = createReminderSettingsReader(() => 'a', store);
  for (const type of types) expect(await reader.isTypeEnabled(type)).toBe(true);
  expect(await reader.hideTitles()).toBe(false);
});

test('a choice is kept, counted once, and survives a restart', async () => {
  const storage = phone();
  const store = createReminderSettings(storage);
  await store.change('a', { tasks: false });
  await Promise.all([store.change('a', { morning: false }), store.change('a', { focus: false })]);
  expect(store.revision()).toBe(3);
  const again = createReminderSettings(storage);
  expect(await again.load('a')).toMatchObject({
    on: true,
    tasks: false,
    morning: false,
    focus: false,
  });
  expect(await again.load('b')).toEqual(defaultReminderSettings);
});

test('each switch stops its own kind, the main switch stops all of them', async () => {
  const store = createReminderSettings(phone());
  const reader = createReminderSettingsReader(() => 'a', store);
  const enabled = () => Promise.all(types.map((type) => reader.isTypeEnabled(type)));
  await store.change('a', { tasks: false });
  expect(await enabled()).toEqual([false, true, true, true]);
  await store.change('a', { morning: false, focus: false });
  expect(await enabled()).toEqual([false, false, false, true]);
  await store.change('a', { on: false });
  expect(await enabled()).toEqual([false, false, false, false]);
});

test('the reader waits for the saved choice', async () => {
  const store = createReminderSettings(phone(JSON.stringify({ on: false, hideNames: true })));
  const reader = createReminderSettingsReader(() => 'a', store);
  expect(await reader.isTypeEnabled(ITEM_REMINDER_TYPE)).toBe(false);
  expect(await reader.hideTitles()).toBe(true);
});

test('without the Profile page an older choice does nothing: it could not be changed back', async () => {
  delete process.env.EXPO_PUBLIC_PROFILE_ENABLED;
  const store = createReminderSettings(phone(JSON.stringify({ on: false, hideNames: true })));
  const reader = createReminderSettingsReader(() => 'a', store);
  expect(await reader.isTypeEnabled(ITEM_REMINDER_TYPE)).toBe(true);
  expect(await reader.hideTitles()).toBe(false);
});

test.each(['{', '[1'])(
  'a broken note hides names, it never shows them by mistake',
  async (text) => {
    const store = createReminderSettings(phone(text));
    expect(await store.load('a')).toEqual({ ...defaultReminderSettings, hideNames: true });
  },
);

test('strange values fall back one by one', async () => {
  const store = createReminderSettings(
    phone(JSON.stringify({ on: 'no', morningTime: '25:00', tasks: false })),
  );
  expect(await store.load('a')).toEqual({ ...defaultReminderSettings, tasks: false });
});

test('the sleeping hours are kept, and half of them counts as none', async () => {
  const sleep = { from: '23:00', to: '07:00' };
  expect((await createReminderSettings(phone(JSON.stringify({ sleep }))).load('a')).sleep).toEqual(
    sleep,
  );
  const half = createReminderSettings(phone(JSON.stringify({ sleep: { from: '23:00' } })));
  expect(await half.load('a')).toEqual(defaultReminderSettings);
});
