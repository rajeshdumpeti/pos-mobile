import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@/api';
import { TrainingProvider } from '../TrainingProvider';
import { useTraining } from '../TrainingContext';
import { LifeWorkoutTile } from '../components/LifeWorkoutTile';
import {
  overviewFixture,
  planFixture,
  exerciseFixture,
  sessionFixture,
  workoutFixture,
} from '../testFixtures';
import { renderWorkout } from '../testSupport';
import type { SaveWorkoutBody, Workout } from '../types';
import { ExercisesScreen } from './ExercisesScreen';
import { FinishedScreen } from './FinishedScreen';
import { TrainingScreen } from './TrainingScreen';
import { WorkoutHomeScreen } from './WorkoutHomeScreen';

const mockService = {
  overview: jest.fn(),
  saveWorkout: jest.fn(),
  workout: jest.fn(),
  signUpUnit: jest.fn(),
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
    usePathname: () => '/workout/training',
    useLocalSearchParams: () => mockParams,
    useIsFocused: () => true,
    Redirect: ({ href }: { href: string }) => <Text>{`Redirect ${href}`}</Text>,
  };
});
jest.mock('@/navigation', () => ({
  routes: { app: { index: '/', life: '/life' } },
  useSafeNavigation: () => ({ backOrReplace: jest.fn() }),
}));
jest.mock('@/features/app-shell/LifeTabBar', () => ({ LifeTabBar: () => null }));
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: { check: async () => ({ authorization: 'authorized' }) },
}));
const mockEngine = { reconcile: jest.fn(async (..._args: unknown[]) => ({ ok: true })) };
jest.mock('@/features/reminders/appEngine', () => ({ getAppReminderEngine: () => mockEngine }));

const NOW = Date.parse('2027-01-18T19:00:00Z');
const active = new Set<(state: string) => void>();
const plan = planFixture({
  sessions: [
    sessionFixture(1, 'Upper body', [
      exerciseFixture({ set_count: 2 }),
      exerciseFixture({
        exercise_key: 'seated_row',
        exercise_name: 'Seated row',
        area: 'back',
        set_count: 1,
        start_load_grams: null,
      }),
    ]),
    sessionFixture(2, 'Legs'),
  ],
});
/** What the server answers to a saved workout. */
const saved = (id: string, body: SaveWorkoutBody, version = 1): Workout => {
  const rest: Partial<SaveWorkoutBody> = { ...body };
  delete rest.timezone;
  delete rest.expected_version;
  return { ...workoutFixture('2027-01-18'), ...(rest as Partial<Workout>), id, version };
};
/** The running clock is hidden from VoiceOver, which reads the bar beside it. */
const hidden = { includeHiddenElements: true };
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
  return null;
};
async function open(page = <TrainingScreen />) {
  const inside = (child: React.ReactElement) => (
    <TrainingProvider>
      <Reader />
      {child}
    </TrainingProvider>
  );
  const view = renderWorkout(inside(page));
  await flush();
  return { ...view, page: async (next: React.ReactElement) => (view.show(inside(next)), flush()) };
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
/** Starts today's workout from the Workout page and goes to the gym screen. */
async function begin() {
  const view = await open(<WorkoutHomeScreen />);
  await press('Start workout');
  expect(mockRouter.navigate).toHaveBeenLastCalledWith('/(app)/workout/training');
  await view.page(<TrainingScreen />);
  return view;
}
const finishAll = async () => {
  await press(/^Set 1 done, 40 kilograms/);
  await press(/^Set 2 done, 40 kilograms/);
  await press('Next: Seated row');
  await press(/^Set 1 done/);
  fireEvent.changeText(screen.getByLabelText('kg'), '32.5');
  await press('Save and mark done');
  await press('Finish workout');
};

let count = 0;
beforeEach(() => {
  jest.clearAllMocks();
  for (const mock of Object.values(mockService)) mock.mockReset();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  active.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const one = listener as (state: string) => void;
    active.add(one);
    return { remove: () => void active.delete(one) };
  });
  count += 1;
  mockAccount = `account-${count}`;
  mockConnectivity = 'online';
  mockParams = {};
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'true';
  process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
  mockService.overview.mockResolvedValue(overviewFixture({ plan }));
  mockService.signUpUnit.mockResolvedValue('kg');
  mockService.saveWorkout.mockImplementation(async (_token, id, body) => saved(id, body));
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED;
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
});

test('a whole workout: numbers filled in, one button, a first weight, finished and saved', async () => {
  mockService.saveWorkout.mockImplementation(async (_token, id, body) => {
    const workout = saved(id, body);
    mockService.overview.mockResolvedValue(overviewFixture({ plan, recent_workouts: [workout] }));
    return workout;
  });
  const view = await begin();
  expect(screen.getByText('0 of 3 sets')).toBeTruthy();
  await finishAll();
  const [, id, body] = mockService.saveWorkout.mock.calls[0]!;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(body).toMatchObject({
    timezone: 'America/New_York',
    name: 'Upper body',
    takes_plan_turn: true,
    plan_session_id: plan.sessions[0]!.id,
    entries: [
      { exercise_key: 'bench_press', sets: [{ amount: 12, load_grams: 40_000 }, { amount: 12 }] },
      { exercise_key: 'seated_row', sets: [{ amount: 12, load_grams: 32_500 }] },
    ],
  });
  expect(body.expected_version).toBeUndefined();
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: '/(app)/workout/finished',
    params: { id },
  });
  // Sent, so nothing about it stays on the phone.
  expect(await AsyncStorage.getItem(`@pos/workout/v1/${mockAccount}`)).toBeNull();
  mockParams = { id };
  await view.page(<FinishedScreen />);
  expect(screen.getByText('Upper body is done')).toBeTruthy();
  expect(screen.getByLabelText(/^Bench press. Next time 42.5 kilograms, 10 reps/)).toBeTruthy();
  expect(screen.queryByText(/Saved on this phone/)).toBeNull();
});

test('the rest: longer, skipped, over, and the phone rings for it', async () => {
  await begin();
  const waiting = () => (mockEngine.reconcile.mock.calls.at(-1)![2] as unknown[]).length;
  await press(/^Set 1 done/);
  expect(screen.getByText('1:30', hidden)).toBeTruthy();
  expect(waiting()).toBe(1);
  await press('30 seconds more');
  expect(screen.getByText('2:00', hidden)).toBeTruthy();
  await press('Skip the rest');
  expect(screen.queryByTestId('rest-bar')).toBeNull();
  expect(waiting()).toBe(0);
  // A tap on the round button takes a set back.
  fireEvent.press(screen.getByRole('checkbox', { name: /^Set 1,/ }));
  await flush();
  expect(screen.getByText('0 of 3 sets')).toBeTruthy();
  await press(/^Set 1 done/);
  // The phone was locked for longer than the rest.
  jest.setSystemTime(Date.now() + 95_000);
  await act(async () => active.forEach((listener) => listener('active')));
  expect(screen.getByText('Rest is over. Go when you’re ready.')).toBeTruthy();
  await press('Close the rest');
  expect(screen.queryByTestId('rest-bar')).toBeNull();
  // The person's own rest is remembered for the next workout.
  await press('More');
  await press(/^Rest between sets/);
  fireEvent.press(screen.getByRole('radio', { name: 'Off' }));
  await press('Done');
  await press(/^Set 2 done/);
  expect(screen.queryByTestId('rest-bar')).toBeNull();
  expect(training.restSeconds).toBe(0);
});

test('swap, skip and remove can all be taken back', async () => {
  await begin();
  await press('Swap this exercise');
  await press('Dumbbell press');
  expect(screen.getByText('Exercise 1 of 2, instead of Bench press')).toBeTruthy();
  await press('Undo');
  expect(screen.getByRole('header', { name: 'Bench press' })).toBeTruthy();
  await press('More');
  await press('Something hurts');
  expect(screen.getByText(/ask a doctor/)).toBeTruthy();
  await press('Skip it today');
  expect(screen.getByRole('header', { name: 'Seated row' })).toBeTruthy();
  await press('Undo');
  await press('Set 1 weight, 40 kg');
  await press('Remove this set');
  expect(screen.getByText('0 of 2 sets')).toBeTruthy();
  await press('Undo');
  expect(screen.getByText('0 of 3 sets')).toBeTruthy();
  await press('Add a set');
  expect(screen.getByText('0 of 4 sets')).toBeTruthy();
  await press('Remove a set');
  expect(screen.getByText('0 of 3 sets')).toBeTruthy();
  await press('Undo');
  expect(screen.getByText('0 of 4 sets')).toBeTruthy();
  await press('More');
  await press('Delete this workout');
  await wait(500);
  expect(training.training).not.toBeNull();
  await press('Delete');
  await wait(500);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(app)/workout');
  expect(training.training).toBeNull();
  act(() => training.takeBack());
  expect(training.training?.name).toBe('Upper body');
});

test('a wrong number is said and changes nothing', async () => {
  await begin();
  await press('Set 1 weight, 40 kg');
  fireEvent.changeText(screen.getByLabelText('kg'), '4o');
  await press('Save and mark done');
  expect(screen.getByRole('alert')).toHaveTextContent(/Check the weight/);
  fireEvent.changeText(screen.getByLabelText('kg'), '45');
  fireEvent.changeText(screen.getByLabelText('reps'), '0');
  await press('Save and mark done');
  expect(screen.getByRole('alert')).toHaveTextContent(/Check the reps/);
  expect(training.training!.exercises[0]!.sets[0]).toMatchObject({
    loadGrams: 40_000,
    done: false,
  });
});

test('finishing early keeps what was done; without a set there is nothing to keep', async () => {
  await begin();
  await press('More');
  await press('Finish workout');
  expect(screen.getByText(/nothing to keep/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Finish now' })).toBeNull();
  await press('Keep going');
  await press(/^Set 1 done/);
  await press('More');
  await press('Finish workout');
  expect(screen.getByText('2 sets are not done')).toBeTruthy();
  await press('Finish now');
  await wait(500);
  expect(mockService.saveWorkout.mock.calls[0]![2].entries[0].sets[1].amount).toBeNull();
});

test('closing POS in the middle loses nothing', async () => {
  const view = await begin();
  await press(/^Set 1 done/);
  view.unmount();
  await open(<WorkoutHomeScreen />);
  expect(screen.getByText(/1 of 3 sets done/)).toBeTruthy();
  // One at a time: another one cannot be started over it.
  expect(screen.queryByRole('button', { name: 'Train something else' })).toBeNull();
  await press('Continue Upper body');
  expect(training.training!.exercises[0]!.sets[0]!.done).toBe(true);
});

test('without a signal it waits on the phone, counts already, and goes out by itself', async () => {
  const view = await begin();
  await net('offline');
  expect(screen.getByText('No signal. Everything is saved on this phone.')).toBeTruthy();
  await finishAll();
  expect(mockService.saveWorkout).not.toHaveBeenCalled();
  const id = training.unsent[0]!.id;
  mockParams = { id };
  await view.page(<FinishedScreen />);
  expect(screen.getByText(/It goes out by itself/)).toBeTruthy();
  await press('Add a note');
  fireEvent.changeText(screen.getByLabelText('How did it feel?'), 'Good');
  await press('Save note');
  await view.page(<WorkoutHomeScreen />);
  expect(screen.getByText('Upper body is done')).toBeTruthy();
  expect(screen.getByText('Done, not sent yet')).toBeTruthy();
  expect(screen.getByText(/1 workout is safe on this phone/)).toBeTruthy();
  await net('online');
  expect(mockService.saveWorkout).toHaveBeenCalledTimes(1);
  expect(mockService.saveWorkout.mock.calls[0]![2]).toMatchObject({ note: 'Good' });
  expect(training.unsent).toEqual([]);
});

test('a lost answer: the same workout goes again under the same ID, with its newest note', async () => {
  const view = await begin();
  mockService.saveWorkout.mockRejectedValueOnce(new ApiError('timeout', 'x'));
  await finishAll();
  const id = training.unsent[0]!.id;
  expect(training.unsent[0]!.refused).toBeUndefined();
  mockParams = { id };
  await view.page(<FinishedScreen />);
  mockService.saveWorkout.mockRejectedValueOnce(
    new ApiError('http', 'x', { status: 409, code: 'workout_version_conflict' }),
  );
  mockService.workout.mockResolvedValue({ ...workoutFixture('2027-01-18'), id, version: 1 });
  await press('Add a note');
  fireEvent.changeText(screen.getByLabelText('How did it feel?'), 'Good');
  await press('Save note');
  const last = mockService.saveWorkout.mock.calls.at(-1)!;
  expect(last[1]).toBe(id);
  expect(last[2]).toMatchObject({ note: 'Good', expected_version: 1 });
  expect(training.unsent).toEqual([]);
});

test('a note written while POS reads the new numbers goes out right after them', async () => {
  const view = await begin();
  let answer = () => undefined as void;
  mockService.overview.mockImplementationOnce(
    () => new Promise((resolve) => (answer = () => resolve(overviewFixture({ plan })))),
  );
  await finishAll();
  const id = mockService.saveWorkout.mock.calls[0]![1];
  mockParams = { id };
  await view.page(<FinishedScreen />);
  await press('Add a note');
  fireEvent.changeText(screen.getByLabelText('How did it feel?'), 'Good');
  await press('Save note');
  await act(async () => answer());
  await flush();
  expect(mockService.saveWorkout).toHaveBeenCalledTimes(2);
  expect(mockService.saveWorkout.mock.calls[1]![2]).toMatchObject({
    note: 'Good',
    expected_version: 1,
  });
  expect(training.unsent).toEqual([]);
});

test('a workout the server refuses stays, says why, and can be sent again or deleted', async () => {
  const view = await begin();
  mockService.saveWorkout.mockRejectedValue(
    new ApiError('http', 'x', { status: 409, code: 'workout_day_full' }),
  );
  await finishAll();
  await view.page(<WorkoutHomeScreen />);
  expect(screen.getByText(/10 workouts is the most/)).toBeTruthy();
  const tries = mockService.saveWorkout.mock.calls.length;
  await press('Try again');
  expect(mockService.saveWorkout).toHaveBeenCalledTimes(tries + 1);
  await press('Delete Upper body from this phone');
  expect(training.unsent).toHaveLength(1);
  await press('Delete');
  expect(training.unsent).toEqual([]);
});

test('free training needs no plan: choose exercises, write one, take one out', async () => {
  mockService.overview.mockResolvedValue(overviewFixture({ plan: null }));
  const view = await open(<WorkoutHomeScreen />);
  await press(/^Just log a workout/);
  await view.page(<TrainingScreen />);
  expect(screen.getByText('Your own workout')).toBeTruthy();
  mockParams = { to: 'training' };
  await view.page(<ExercisesScreen />);
  const box = (name: RegExp) => screen.getByRole('checkbox', { name });
  fireEvent.press(box(/^Exercise bike/));
  fireEvent.press(box(/^Plank/));
  fireEvent.press(box(/^Plank/));
  await flush();
  expect(training.training!.exercises.map((item) => item.key)).toEqual(['exercise_bike']);
  await view.page(<TrainingScreen />);
  await press('Set 1 distance, not set');
  fireEvent.changeText(screen.getByLabelText('km'), '5,5');
  await press('Save and mark done');
  await press('Finish workout');
  expect(mockService.saveWorkout.mock.calls[0]![2]).toMatchObject({
    name: 'Workout',
    plan_session_id: null,
    takes_plan_turn: false,
    entries: [{ planned_set_count: 0, sets: [{ amount: 15, distance_meters: 5500 }] }],
  });
});

test('another workout of the plan does not take the turn', async () => {
  await open(<WorkoutHomeScreen />);
  await press('Train something else');
  await press(/^Legs/);
  await wait(500);
  expect(training.training).toMatchObject({ name: 'Legs', takesTurn: false });
});

test('a full phone is said while it can still be helped', async () => {
  await begin();
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('full'));
  await press(/^Set 1 done/);
  expect(screen.getByText(/no space left/)).toBeTruthy();
  jest.mocked(AsyncStorage.setItem).mockRestore?.();
});

test('Life shows it, and with the switch off there is nothing at all', async () => {
  const view = await begin();
  await view.page(<LifeWorkoutTile />);
  expect(button('Workout, Upper body is going on. 0 of 3 sets done')).toBeTruthy();
  view.unmount();
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'false';
  await open();
  expect(training.ready).toBe(false);
  expect(mockEngine.reconcile.mock.calls.at(-1)![2]).toEqual([]);
});
