import { act, fireEvent, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@/api';
import { TrainingProvider } from '../TrainingProvider';
import { useTraining } from '../TrainingContext';
import {
  choiceFixture,
  entryFixture,
  overviewFixture,
  uuid,
  workoutFixture,
} from '../testFixtures';
import { renderWorkout } from '../testSupport';
import { usePlanCopy } from '../data/usePlanCopy';
import { COPY_PREFIX } from '../data/planCopy';
import type { DayChange, SaveWorkoutBody, Workout, WorkoutOverview } from '../types';
import { DetailsScreen } from './DetailsScreen';
import { ExerciseScreen } from './ExerciseScreen';
import { HistoryScreen } from './HistoryScreen';
import { OneDayScreen } from './OneDayScreen';
import { WeekScreen } from './WeekScreen';
import { ReminderCard } from '../components/ReminderCard';
import { reminderChoice } from '../data/reminderChoice';
import { WorkoutHomeScreen } from './WorkoutHomeScreen';

const mockService = {
  overview: jest.fn(),
  saveWorkout: jest.fn(),
  workout: jest.fn(),
  signUpUnit: jest.fn(),
  deleteWorkout: jest.fn(),
  history: jest.fn(),
  changeDays: jest.fn(),
  saveRestNote: jest.fn(),
  saveNextTarget: jest.fn(),
  deleteNextTarget: jest.fn(),
};
jest.mock('../data/service', () => ({
  get workoutService() {
    return mockService;
  },
}));
let mockAccount = 'account-0';
jest.mock('@/features/today/PlanningProvider', () => ({
  planningRoot: ['daily-planning'],
  usePlanning: () => ({
    account: mockAccount,
    credential: () => 'token',
    current: () => true,
    recover: async () => undefined,
  }),
}));
let mockConnectivity = 'online';
const mockNet = new Set<() => void>();
jest.mock('@/features/auth/integration/useConnectivity', () => {
  const { useSyncExternalStore } = jest.requireActual('react');
  return {
    useAuthenticationConnectivity: () =>
      useSyncExternalStore(
        (listener: () => void) => {
          mockNet.add(listener);
          return () => mockNet.delete(listener);
        },
        () => mockConnectivity,
      ),
  };
});
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
const mockRouter = {
  navigate: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canDismiss: () => true,
};
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    useRouter: () => mockRouter,
    usePathname: () => '/workout',
    useLocalSearchParams: () => mockParams,
    useIsFocused: () => true,
    Redirect: ({ href }: { href: string }) => <Text>{`Redirect ${href}`}</Text>,
  };
});
jest.mock('@/navigation', () => ({
  routes: {
    app: { index: '/', life: '/life', notificationPermission: '/notification-permission' },
  },
  useSafeNavigation: () => ({ backOrReplace: mockBack }),
}));
jest.mock('@/features/app-shell/LifeTabBar', () => ({ LifeTabBar: () => null }));
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: { check: async () => ({ authorization: mockAuthorization }) },
}));
let mockAuthorization = 'authorized';
const mockEngine = { reconcile: jest.fn(async (..._args: unknown[]) => ({ ok: true })) };
jest.mock('@/features/reminders/appEngine', () => ({ getAppReminderEngine: () => mockEngine }));

// January 23, 2027 is a Saturday. The plan trains on Monday, Wednesday and Friday.
const NOW = Date.parse('2027-01-23T17:00:00Z');
const done = workoutFixture('2027-01-20', {
  note: 'Good day',
  entries: [entryFixture([12, 12, 12], 40_000)],
});
const before = workoutFixture('2027-01-18', {
  plan_session_id: uuid(13),
  entries: [entryFixture([12, 12, 10], 40_000)],
});
const shown: WorkoutOverview = overviewFixture({
  local_date: '2027-01-23',
  recent_workouts: [done, before],
});
const saved = (id: string, body: SaveWorkoutBody, version = 2): Workout => {
  const rest: Partial<SaveWorkoutBody> = { ...body };
  delete rest.timezone;
  delete rest.expected_version;
  return { ...done, ...(rest as Partial<Workout>), id, version };
};
const http = (status: number, code: string) => new ApiError('http', 'x', { status, code });
const flush = async () => {
  for (let i = 0; i < 8; i += 1)
    await act(async () => void (await jest.advanceTimersByTimeAsync(5)));
};
const wait = async (ms: number) => {
  await act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  await flush();
};
let training: ReturnType<typeof useTraining>;
const Reader = () => {
  training = useTraining();
  usePlanCopy();
  return null;
};
async function open(page: React.ReactElement, params: Record<string, string> = {}) {
  mockParams = params;
  const inside = (child: React.ReactElement) => (
    <TrainingProvider>
      <Reader />
      {child}
    </TrainingProvider>
  );
  const view = renderWorkout(inside(page));
  await flush();
  return {
    ...view,
    page: async (next: React.ReactElement, more: Record<string, string> = {}) => {
      mockParams = more;
      view.show(inside(next));
      await flush();
    },
  };
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => {
  fireEvent.press(button(name));
  await flush();
};
async function net(state: 'online' | 'offline') {
  mockConnectivity = state;
  await act(async () => mockNet.forEach((listener) => listener()));
  await flush();
}

let count = 0;
beforeEach(() => {
  jest.clearAllMocks();
  for (const mock of Object.values(mockService)) mock.mockReset();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  count += 1;
  mockAccount = `records-${count}`;
  mockConnectivity = 'online';
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'true';
  mockService.overview.mockResolvedValue(shown);
  mockService.signUpUnit.mockResolvedValue('kg');
  mockService.saveWorkout.mockImplementation(async (_token, id, body) => saved(id, body));
  mockService.changeDays.mockImplementation(async (_token, _zone, changes: DayChange[]) => ({
    ...shown,
    day_choices: changes
      .filter((change) => change.choice)
      .map((change) =>
        choiceFixture(change.local_date, change.choice!, {
          decided_at: '2027-01-23T17:00:00Z',
          plan_session_id: change.plan_session_id ?? null,
        }),
      ),
  }));
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED;
});

test('a missed day: do it today, and undo asks again', async () => {
  await open(<WorkoutHomeScreen />);
  expect(screen.getByText('Friday didn’t happen')).toBeTruthy();
  await press('Do it today');
  expect(mockService.changeDays).toHaveBeenLastCalledWith('token', 'America/New_York', [
    { local_date: '2027-01-22', choice: 'moved' },
    { local_date: '2027-01-23', choice: 'added' },
  ]);
  // The coach card fades to its new words.
  await wait(700);
  expect(button('Start workout')).toBeTruthy();
  await press('Undo');
  expect(mockService.changeDays.mock.calls.at(-1)![2]).toEqual([
    { local_date: '2027-01-22', choice: null },
    { local_date: '2027-01-23', choice: null },
  ]);
  await wait(700);
  expect(screen.getByText('Friday didn’t happen')).toBeTruthy();
});

test('not today: a failed answer stays in the sheet and nothing is shown as moved', async () => {
  await open(<WorkoutHomeScreen />);
  await press('Not today');
  mockService.changeDays.mockRejectedValueOnce(new ApiError('timeout', 'x'));
  await press(/^Skip it this time/);
  expect(screen.getByText(/answer did not arrive/)).toBeTruthy();
  await press(/^Skip it this time/);
  expect(mockService.changeDays.mock.calls.at(-1)![2]).toEqual([
    { local_date: '2027-01-22', choice: 'skipped', plan_session_id: uuid(12) },
  ]);
  expect(screen.getByText('Legs skipped')).toBeTruthy();
});

test('without a signal, do it today just starts it', async () => {
  await open(<WorkoutHomeScreen />);
  await net('offline');
  await press('Do it today');
  expect(mockService.changeDays).not.toHaveBeenCalled();
  expect(training.training).toMatchObject({ name: 'Legs', takesTurn: true });
});

test('correcting a set: saved, the coach follows, and undo brings the old numbers back', async () => {
  await open(<DetailsScreen />, { id: done.id });
  expect(
    screen.getByLabelText(/Plan: 3 sets, 3 × 12 reps, 40 kg. You did: 3 × 12 reps, 40 kg/),
  ).toBeTruthy();
  await press('More');
  await press('Correct my numbers');
  await press('Bench press, set 3, 40 kilograms, 12 reps');
  fireEvent.changeText(screen.getByLabelText('reps'), 'x');
  await press('Save');
  expect(screen.getByRole('alert')).toHaveTextContent(/Check the reps/);
  fireEvent.changeText(screen.getByLabelText('reps'), '9');
  mockService.overview.mockResolvedValue({ ...shown, recent_workouts: [before] });
  await press('Save');
  const [, id, body] = mockService.saveWorkout.mock.calls[0]!;
  expect(id).toBe(done.id);
  expect(body).toMatchObject({ expected_version: 1, note: 'Good day', takes_plan_turn: true });
  expect(body.entries[0].sets.map((set: { amount: number }) => set.amount)).toEqual([12, 12, 9]);
  expect(screen.getByText('Corrected. Next time is updated too.')).toBeTruthy();
  await press('Undo');
  expect(mockService.saveWorkout.mock.calls.at(-1)![2].entries[0].sets[2].amount).toBe(12);
});

test('correcting an older one does not claim that next time changes', async () => {
  await open(<DetailsScreen />, { id: before.id });
  await press('More');
  await press('Correct my numbers');
  await press('Bench press, set 3, 40 kilograms, 10 reps');
  await press('Less reps');
  await press('Save');
  expect(screen.getByText('Corrected')).toBeTruthy();
});

test('a set can be taken away, but never the last one', async () => {
  const one = { ...done, entries: [entryFixture([12, null, null], 40_000)] };
  mockService.overview.mockResolvedValue({ ...shown, recent_workouts: [one] });
  await open(<DetailsScreen />, { id: done.id });
  await press('More');
  await press('Correct my numbers');
  await press('Bench press, set 1, 40 kilograms, 12 reps');
  expect(screen.queryByRole('button', { name: 'I did not do this set' })).toBeNull();
  await press('Back to all sets');
  await press('Bench press, set 2, not done');
  await press('Save');
  expect(mockService.saveWorkout.mock.calls[0]![2].entries[0].sets[1]).toMatchObject({
    amount: 12,
    load_grams: 40_000,
  });
});

test('deleting asks first, goes back, and undo stores it again', async () => {
  const view = await open(<DetailsScreen />, { id: done.id });
  await press('More');
  await press('Delete this workout');
  await wait(500);
  expect(mockService.deleteWorkout).not.toHaveBeenCalled();
  mockService.deleteWorkout.mockRejectedValueOnce(new ApiError('network', 'x'));
  await press('Delete');
  expect(screen.getByText(/Your workout is still here/)).toBeTruthy();
  mockService.deleteWorkout.mockResolvedValueOnce(undefined);
  mockService.overview.mockResolvedValue({ ...shown, recent_workouts: [before] });
  await press('Delete');
  // iOS: the page goes back only after the pop-up has left.
  expect(mockBack).not.toHaveBeenCalled();
  await wait(500);
  expect(mockBack).toHaveBeenCalledTimes(1);
  await view.page(<HistoryScreen />);
  expect(screen.getAllByRole('button', { name: /^Upper body/ })).toHaveLength(1);
  await press('Undo');
  const [, id, body] = mockService.saveWorkout.mock.calls[0]!;
  expect(id).toBe(done.id);
  expect(body.expected_version).toBeUndefined();
  expect(body.note).toBe('Good day');
});

test('a workout that is already gone counts as deleted', async () => {
  await open(<DetailsScreen />, { id: done.id });
  mockService.deleteWorkout.mockRejectedValueOnce(http(404, 'workout_not_found'));
  await press('More');
  await press('Delete this workout');
  await wait(500);
  await press('Delete');
  await wait(500);
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('history shows the last ones at once and the older ones when asked', async () => {
  const old = workoutFixture('2026-11-02', { name: 'Old one' });
  mockService.overview.mockResolvedValue({
    ...shown,
    has_more_workouts: true,
    rest_notes: [{ local_date: '2027-01-21', feeling: 'a_bit_sore', note: null }],
  });
  mockService.history.mockRejectedValueOnce(new ApiError('timeout', 'x'));
  await open(<HistoryScreen />);
  expect(screen.getByRole('header', { name: 'January 2027' })).toBeTruthy();
  expect(button(/^A bit sore/)).toBeTruthy();
  await press('Show older workouts');
  expect(screen.getByText('That took too long. Try again.')).toBeTruthy();
  mockService.history.mockResolvedValueOnce({
    items: [done, before, old],
    next_cursor: null,
    has_more: false,
  });
  await press('Show older workouts');
  expect(screen.getByRole('header', { name: 'November 2026' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /^Upper body/ })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Show older workouts' })).toBeNull();
  await press(/^Old one/);
  expect(mockRouter.navigate).toHaveBeenCalledWith({
    pathname: '/(app)/workout/details',
    params: { id: old.id },
  });
});

test('an older workout is read by itself; one that is gone is said calmly', async () => {
  const old = workoutFixture('2026-11-02', { name: 'Old one' });
  mockService.workout.mockResolvedValueOnce(old);
  const view = await open(<DetailsScreen />, { id: old.id });
  expect(screen.getByRole('header', { name: 'Old one' })).toBeTruthy();
  view.unmount();
  mockService.workout.mockRejectedValue(http(404, 'workout_not_found'));
  await open(<DetailsScreen />, { id: uuid(99) });
  expect(screen.getByText(/It may have been deleted/)).toBeTruthy();
});

test('own numbers for next time, and back to the coach', async () => {
  await open(<ExerciseScreen />, { key: 'bench_press' });
  expect(screen.getByText('42.5 kg × 10 reps')).toBeTruthy();
  expect(screen.getByLabelText('Your best set, 40 kilograms, 12 reps')).toBeTruthy();
  await press('Change Bench press for next time');
  fireEvent.changeText(screen.getByLabelText('kg'), '50');
  mockService.saveNextTarget.mockResolvedValue({
    ...shown,
    next_targets: [
      {
        exercise_key: 'bench_press',
        target_amount: 10,
        load_grams: 50_000,
        set_at: '2027-01-23T17:00:00Z',
      },
    ],
  });
  await press('Use this');
  expect(mockService.saveNextTarget).toHaveBeenCalledWith(
    'token',
    'America/New_York',
    'bench_press',
    { target_amount: 10, load_grams: 50_000 },
  );
  await wait(700);
  expect(screen.getByText('50 kg × 10 reps')).toBeTruthy();
  mockService.deleteNextTarget.mockResolvedValue(shown);
  await press('Go back to what the coach says');
  await wait(700);
  expect(screen.getByText('42.5 kg × 10 reps')).toBeTruthy();
});

test('a rest day: how the body feels, and back again when it could not be saved', async () => {
  await open(<OneDayScreen />, { date: '2027-01-21' });
  mockService.saveRestNote.mockRejectedValueOnce(new ApiError('network', 'x'));
  const sore = () => screen.getByRole('radio', { name: 'Very sore' });
  fireEvent.press(sore());
  await flush();
  expect(sore().props.accessibilityState.checked).toBe(false);
  expect(screen.getByText(/No signal/)).toBeTruthy();
  mockService.saveRestNote.mockResolvedValue({
    ...shown,
    rest_notes: [{ local_date: '2027-01-21', feeling: 'very_sore', note: null }],
  });
  fireEvent.press(sore());
  await flush();
  expect(sore().props.accessibilityState.checked).toBe(true);
  expect(mockService.saveRestNote).toHaveBeenLastCalledWith('token', 'America/New_York', {
    local_date: '2027-01-21',
    feeling: 'very_sore',
    note: null,
  });
});

test('closed and opened without a signal: the plan is there, and notes are safe', async () => {
  const view = await open(<WorkoutHomeScreen />);
  expect(await AsyncStorage.getItem(COPY_PREFIX + mockAccount)).not.toMatch(/Good day/);
  view.unmount();
  mockConnectivity = 'offline';
  mockService.overview.mockClear();
  const again = await open(<WorkoutHomeScreen />);
  expect(mockService.overview).not.toHaveBeenCalled();
  expect(screen.getByText('Friday didn’t happen')).toBeTruthy();
  // The copy has no notes. Changing a workout from it would delete them on the server.
  await again.page(<DetailsScreen />, { id: done.id });
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(screen.getByText(/back when you are online/)).toBeTruthy();
  await net('online');
  expect(screen.getByText('Good day')).toBeTruthy();
  await press('More');
  expect(button('Correct my numbers')).toBeTruthy();
});

test('switched off by the server: the copy goes too', async () => {
  const view = await open(<WorkoutHomeScreen />);
  view.unmount();
  mockService.overview.mockRejectedValue(http(404, 'workout_not_enabled'));
  await open(<WorkoutHomeScreen />);
  expect(await AsyncStorage.getItem(COPY_PREFIX + mockAccount)).toBeNull();
});

test('the week: what went up, and the week before', async () => {
  const stronger = { ...done, entries: [entryFixture([10, 10, 10], 42_500)] };
  const last = workoutFixture('2027-01-13', { entries: [entryFixture([12, 12, 12], 40_000)] });
  mockService.overview.mockResolvedValue({ ...shown, recent_workouts: [stronger, last] });
  await open(<WeekScreen />);
  expect(screen.getByText('1 exercise went up')).toBeTruthy();
  expect(screen.getByText('Now 42.5 kg × 10, 10, 10\nWas 40 kg × 12, 12, 12')).toBeTruthy();
  expect(button('Next week').props.accessibilityState.disabled).toBe(true);
  await press('Week before');
  expect(screen.getByRole('header', { name: 'Last week' })).toBeTruthy();
  expect(button('Week before').props.accessibilityState.disabled).toBe(true);
});

describe('the training reminder', () => {
  type Call = [string, unknown, { entityId: string; title: string }[]];
  const waiting = () =>
    (mockEngine.reconcile.mock.calls as unknown as Call[])
      .filter(([type]) => type === 'workout.day')
      .at(-1)?.[2];
  const toggle = async (name: string) => {
    fireEvent.press(screen.getByRole('switch', { name }));
    await flush();
  };
  beforeEach(() => {
    process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
    mockAuthorization = 'authorized';
  });
  afterEach(() => delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED);

  test('off at first; on plans the next days; off takes them back', async () => {
    await open(<ReminderCard />);
    expect(waiting()).toEqual([]);
    expect(screen.queryByText('Time')).toBeNull();
    await toggle('Remind me on training days');
    expect(waiting()!.map((item) => [item.entityId, item.title])).toEqual([
      ['2027-01-25', 'Legs today'],
      ['2027-01-27', 'Training day'],
      ['2027-01-29', 'Training day'],
    ]);
    await toggle('Show the workout’s name');
    expect(waiting()![0]!.title).toBe('POS reminder');
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    await toggle('Remind me on training days');
    expect(waiting()).toEqual([]);
  });
  test('asks for notifications only when it is turned on, and says when they are blocked', async () => {
    mockAuthorization = 'notDetermined';
    const view = await open(<ReminderCard />);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    await toggle('Remind me on training days');
    expect(mockRouter.navigate).toHaveBeenCalledWith('/notification-permission');
    view.unmount();
    mockAccount += '-blocked';
    mockAuthorization = 'denied';
    await open(<ReminderCard />);
    await toggle('Remind me on training days');
    expect(button('Open Settings')).toBeTruthy();
  });
  test('a failed read leaves the waiting ones alone, the server’s off takes them back', async () => {
    await reminderChoice.change(mockAccount, { on: true });
    mockService.overview.mockRejectedValue(new ApiError('network', 'x'));
    const view = await open(<ReminderCard />);
    expect(waiting()).toBeUndefined();
    view.unmount();
    mockService.overview.mockRejectedValue(http(404, 'workout_not_enabled'));
    await open(<ReminderCard />);
    expect(waiting()).toEqual([]);
  });
});
