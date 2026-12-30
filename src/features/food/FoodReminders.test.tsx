import { act, render, waitFor } from '@testing-library/react-native';
import { parseReminderTap, REMINDER_DATA_VERSION, REMINDER_ID_PREFIX } from '@/lib/reminders';
import { targetToRoute } from '@/features/reminders/tapHandling';
import { FoodState, type FoodContext } from './FoodContext';
import { FoodReminders } from './FoodReminders';
import { foodReminderChoice } from './data/reminderChoice';
import { TODAY, overviewFixture } from './testFixtures';

let mockAccount = 'a';
let mockCount = 0;
jest.mock('@/features/today/PlanningProvider', () => ({
  ...jest.requireActual('@/features/today/PlanningProvider'),
  usePlanning: () => ({ account: mockAccount }),
}));
jest.mock('expo-router', () => ({ usePathname: () => '/' }));
const mockReconcile = jest.fn();
jest.mock('@/features/reminders/appEngine', () => ({
  getAppReminderEngine: () => ({ reconcile: mockReconcile }),
}));

const show = (food?: Partial<FoodContext>) =>
  render(
    <FoodState.Provider
      value={
        food && ({ off: false, today: TODAY, zone: 'UTC', entries: [], ...food } as FoodContext)
      }
    >
      <FoodReminders />
    </FoodState.Provider>,
  );
const planned = () => mockReconcile.mock.calls.map(([, , wanted]) => wanted.length);

beforeEach(() => {
  mockReconcile.mockReset();
  mockCount += 1;
  mockAccount = `account-${mockCount}`;
  process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
  process.env.EXPO_PUBLIC_FOOD_ENABLED = 'true';
  jest.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`) });
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  delete process.env.EXPO_PUBLIC_FOOD_ENABLED;
});

test.each([
  ['never chosen', undefined, overviewFixture(), 0],
  ['switched on', true, overviewFixture(), 2],
  ['switched on, but without goals', true, overviewFixture({ settings: null }), 0],
])('waiting reminders match the choice: %s', async (_name, on, overview, count) => {
  if (on) await foodReminderChoice.change(mockAccount, { on });
  show({ overview });
  await waitFor(() => expect(planned().at(-1)).toBe(count));
});

test('they are left alone while Food cannot be read, and removed when it is off', async () => {
  await foodReminderChoice.change(mockAccount, { on: true });
  const first = show({ overview: undefined });
  await act(async () => undefined);
  expect(mockReconcile).not.toHaveBeenCalled();
  first.unmount();
  show(undefined);
  await waitFor(() => expect(planned()).toEqual([0]));
});

test('removed once when the build has no Food', async () => {
  delete process.env.EXPO_PUBLIC_FOOD_ENABLED;
  await foodReminderChoice.change(mockAccount, { on: true });
  show({ overview: overviewFixture() });
  await waitFor(() => expect(planned()).toEqual([0]));
});

test('nothing at all without the reminder switch of the build', async () => {
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  await foodReminderChoice.change(mockAccount, { on: true });
  show({ overview: overviewFixture() });
  await act(async () => undefined);
  expect(mockReconcile).not.toHaveBeenCalled();
});

test('a tap opens Food, only for the signed-in account', () => {
  const tap = {
    identifier: `${REMINDER_ID_PREFIX}a:food.day:x`,
    data: { v: REMINDER_DATA_VERSION, target: { screen: 'food' } },
  };
  expect(parseReminderTap(tap, 'b')).toBeNull();
  expect(targetToRoute(parseReminderTap(tap, 'a')!, TODAY, 'n')).toEqual({
    pathname: '/(app)/food',
  });
});
