import { act, fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@/api';
import { createListener } from '@/features/voice/listening/listener';
import type { VoiceOfferFor } from '@/features/voice/VoiceEntryProvider';
import { fakeNative } from '@/features/voice/testSupport';
import { TrainingProvider } from '../TrainingProvider';
import { useTraining } from '../TrainingContext';
import { TrainingScreen } from '../screens/TrainingScreen';
import { WorkoutHomeScreen } from '../screens/WorkoutHomeScreen';
import { overviewFixture, planFixture, uuid, workoutFixture } from '../testFixtures';
import { renderWorkout } from '../testSupport';
import type { SetupValues, WorkoutOverview } from '../types';
import { TellCoachProvider } from './TellCoachProvider';

const mockService = { overview: jest.fn(), saveDaySetup: jest.fn(), signUpUnit: jest.fn() };
jest.mock('../data/service', () => ({
  get workoutService() {
    return mockService;
  },
}));
let mockAccount = 'coach-0';
jest.mock('@/features/today/PlanningProvider', () => ({
  planningRoot: ['daily-planning'],
  usePlanning: () => ({
    account: mockAccount,
    credential: () => 'token',
    current: () => true,
    recover: async () => undefined,
  }),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => 'online',
}));
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
let mockPath = '/workout';
const mockRouter = { navigate: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    useRouter: () => mockRouter,
    usePathname: () => mockPath,
    useIsFocused: () => true,
    Redirect: ({ href }: { href: string }) => <Text>{`Redirect ${href}`}</Text>,
  };
});
jest.mock('@/navigation', () => ({
  routes: {
    app: { index: '/', life: '/life', notificationPermission: '/notification-permission' },
  },
  useSafeNavigation: () => ({ backOrReplace: jest.fn() }),
}));
jest.mock('@/features/app-shell/LifeTabBar', () => ({ LifeTabBar: () => null }));
let mockPermission = 'authorized';
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: { check: async () => ({ authorization: mockPermission }) },
}));
const mockEngine = { reconcile: jest.fn(async (..._args: unknown[]) => ({ ok: true })) };
jest.mock('@/features/reminders/appEngine', () => ({ getAppReminderEngine: () => mockEngine }));

let mockCanListen = true;
jest.mock('@/features/voice/availability', () => ({
  useVoiceAvailability: () => ({ enabled: mockCanListen }),
}));
let mockVoice: { createListener: jest.Mock; setOffer: jest.Mock; open: jest.Mock };
jest.mock('@/features/voice/VoiceEntryProvider', () => ({ useVoiceEntry: () => mockVoice }));

const NOW = Date.parse('2027-01-18T14:00:00Z'); // 9 AM in New York
let fake: ReturnType<typeof fakeNative>;
let training: ReturnType<typeof useTraining>;
const Reader = () => {
  training = useTraining();
  return null;
};
const flush = async () => {
  for (let i = 0; i < 8; i += 1)
    await act(async () => void (await jest.advanceTimersByTimeAsync(5)));
};
const wait = async (ms: number) => {
  await act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  await flush();
};
const press = async (name: string | RegExp) => {
  fireEvent.press(screen.getByRole('button', { name }));
  await flush();
};
async function open(page = <WorkoutHomeScreen />) {
  const inside = (child: React.ReactElement) => (
    <TrainingProvider>
      <TellCoachProvider>
        <Reader />
        {child}
      </TellCoachProvider>
    </TrainingProvider>
  );
  const view = renderWorkout(inside(page));
  await flush();
  return { ...view, page: async (next: React.ReactElement) => (view.show(inside(next)), flush()) };
}
async function speak(words: string) {
  await act(async () => {
    fake.emit.listening();
    fake.emit.partial(words);
  });
}
async function say(words: string) {
  await speak(words);
  await act(async () => {
    fake.emit.final(words);
    fake.emit.end('stopped');
  });
  await flush();
}
/** The server answers with the day as it was sent. */
const keeps = (base: Partial<WorkoutOverview> = {}) =>
  mockService.saveDaySetup.mockImplementation(
    async (_token: string, _zone: string, date: string, setup: SetupValues) =>
      overviewFixture({
        ...base,
        day_setups:
          setup.start_time || setup.plan_session_id || setup.exercises.length
            ? [{ ...setup, local_date: date, set_at: new Date(Date.now()).toISOString() }]
            : [],
      }),
  );

let count = 0;
beforeEach(() => {
  jest.clearAllMocks();
  for (const mock of Object.values(mockService)) mock.mockReset();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  count += 1;
  mockAccount = `coach-${count}`;
  mockPath = '/workout';
  mockPermission = 'authorized';
  mockCanListen = true;
  fake = fakeNative();
  mockVoice = {
    open: jest.fn(),
    setOffer: jest.fn(),
    createListener: jest.fn(() =>
      createListener({
        native: fake.native,
        consentSeen: () => true,
        markConsentSeen: () => undefined,
      }),
    ),
  };
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'true';
  process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
  mockService.overview.mockResolvedValue(overviewFixture());
  keeps();
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED;
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
});

test('at home in the morning: say it, answer, add it, and the day is ready with a reminder', async () => {
  await open();
  await press('Tell your coach');
  await speak('Gym this evening');
  // What it understood shows while someone still speaks.
  expect(screen.getByLabelText('What time this evening?')).toBeTruthy();
  await say('Gym this evening, dumbbell 20 kg 10 reps each 3 sets');
  expect(screen.getByRole('button', { name: 'Answer the question first' })).toBeDisabled();
  await press('6:00 PM');
  await press('Biceps curl');
  expect(screen.getByLabelText('Today at 6:00 PM, You get a reminder')).toBeTruthy();
  expect(mockService.saveDaySetup).not.toHaveBeenCalled();
  await press('Add');
  expect(mockService.saveDaySetup).toHaveBeenCalledWith(
    'token',
    'America/New_York',
    '2027-01-18',
    expect.objectContaining({
      start_time: '18:00',
      exercises: [expect.objectContaining({ exercise_key: 'biceps_curl', change: 'added' })],
    }),
  );
  // The coach card fades to its new words.
  await wait(1_000);
  expect(screen.getByText('Upper body at 6:00 PM')).toBeTruthy();
  expect(
    screen.getByLabelText(/^Biceps curl, 3 sets of 10 reps, 20 kilograms, Added by you/),
  ).toBeTruthy();
  const [, , requests] = mockEngine.reconcile.mock.calls
    .filter(([type]) => type === 'workout.day')
    .at(-1)! as [string, unknown, { trigger: { instant: string } }[]];
  expect(requests.map((one) => one.trigger.instant)).toEqual(['2027-01-18T23:00:00.000Z']);
  // One tap takes all of it back.
  await press('Undo');
  expect(mockService.saveDaySetup).toHaveBeenLastCalledWith(
    'token',
    'America/New_York',
    '2027-01-18',
    { plan_session_id: null, start_time: null, exercises: [] },
  );
  await wait(1_000);
  expect(screen.queryByText('Upper body at 6:00 PM')).toBeNull();
});

test('POS asks for notifications only after a time was added, and never promises more', async () => {
  mockPermission = 'notDetermined';
  await open();
  await press('Tell your coach');
  await say('gym at 7');
  expect(screen.getByLabelText('Today at 7:00 PM, POS asks if it may remind you')).toBeTruthy();
  expect(mockRouter.navigate).not.toHaveBeenCalled();
  await press('Add');
  await wait(500);
  expect(mockRouter.navigate).toHaveBeenCalledWith('/notification-permission');
});

test('no signal: nothing is lost, and the same button saves it later', async () => {
  await open();
  mockService.saveDaySetup.mockRejectedValueOnce(new ApiError('network', 'x'));
  await press('Tell your coach');
  await say('legs today');
  await press('Add');
  expect(screen.getByText(/^No signal/)).toBeTruthy();
  await press('Add');
  expect(mockService.saveDaySetup).toHaveBeenCalledTimes(2);
  expect(mockService.saveDaySetup.mock.calls[1]![3]).toMatchObject({ plan_session_id: uuid(12) });
  expect(screen.getAllByText('Legs').length).toBeGreaterThan(0);
});

test('numbers can be changed or left out by hand before adding', async () => {
  await open();
  await press('Tell your coach');
  await say('plank and squats 60 kg 3 sets of 8');
  await press(/^Squat/);
  fireEvent.changeText(screen.getByLabelText('kg'), '62.5');
  await press('More sets');
  await press('Done');
  await press(/^Plank/);
  await press('Leave it out');
  await press('Add');
  expect(mockService.saveDaySetup.mock.calls[0]![3].exercises).toEqual([
    expect.objectContaining({
      exercise_key: 'squat',
      set_count: 4,
      target_amount: 8,
      load_grams: 62_500,
    }),
  ]);
});

test('says plainly what it did not understand or can’t do yet', async () => {
  await open();
  await press('Tell your coach');
  await say('hello how are you');
  expect(screen.getByText(/did not find a time, a workout or an exercise/)).toBeTruthy();
  await press('Try again');
  await say('only 20 minutes');
  expect(screen.getByText(/can’t make the workout shorter yet/)).toBeTruthy();
  await press('Try again');
  await say('');
  expect(screen.getByText('I did not catch that.')).toBeTruthy();
  expect(mockService.saveDaySetup).not.toHaveBeenCalled();
  // Closing stops the microphone.
  await press('Try again');
  await speak('squat');
  await press('Cancel');
  expect(fake.native.cancel).toHaveBeenCalled();
});

test('without voice the same sentence can be typed', async () => {
  mockCanListen = false;
  await open();
  await press('Tell your coach');
  expect(mockVoice.createListener).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText('What do you want to train today?'), 'legs at 6');
  await press('Next');
  await press('Add');
  expect(mockService.saveDaySetup.mock.calls[0]![3]).toMatchObject({
    plan_session_id: uuid(12),
    start_time: '18:00',
  });
});

test('at the gym it goes into the workout, works without a server, and nothing is done', async () => {
  const view = await open();
  await press('Start workout');
  mockPath = '/workout/training';
  await view.page(<TrainingScreen />);
  await press('Tell your coach');
  await say('plank 60 seconds 3 sets');
  expect(screen.getByText('Nothing is marked as done.')).toBeTruthy();
  await press('Add');
  expect(mockService.saveDaySetup).not.toHaveBeenCalled();
  expect(training.training!.exercises.map((item) => item.name)).toEqual(['Bench press', 'Plank']);
  expect(training.training!.exercises[1]!.sets.some((set) => set.done)).toBe(false);
  await press('Undo');
  expect(training.training!.exercises).toHaveLength(1);
  await press('Tell your coach');
  await say('gym at 6');
  expect(screen.getByText(/training already/)).toBeTruthy();
});

test('today by hand: another time, another workout, and taking one out asks first', async () => {
  mockService.overview.mockResolvedValue(
    overviewFixture({
      plan: planFixture({
        sessions: [
          {
            ...planFixture().sessions[0]!,
            exercises: [
              ...planFixture().sessions[0]!.exercises,
              ...planFixture().sessions[1]!.exercises,
            ],
          },
          planFixture().sessions[1]!,
        ],
      }),
    }),
  );
  await open();
  await press('Choose a time for today');
  await press('7:00 PM');
  expect(mockService.saveDaySetup.mock.calls[0]![3]).toMatchObject({ start_time: '19:00' });
  await press(/^Upper body, today. Choose another workout/);
  await press(/^Legs/);
  expect(mockService.saveDaySetup.mock.calls[1]![3]).toMatchObject({
    start_time: '19:00',
    plan_session_id: uuid(12),
  });
});

test('taking an exercise out for today asks first', async () => {
  const [upper, legs, full] = planFixture().sessions;
  const plan = planFixture({
    sessions: [{ ...upper!, exercises: [...upper!.exercises, ...legs!.exercises] }, legs!, full!],
  });
  mockService.overview.mockResolvedValue(overviewFixture({ plan }));
  keeps({ plan });
  await open();
  await press(/^Squat/);
  await press('Take it out today');
  await wait(500);
  expect(screen.getByText('Take out Squat?')).toBeTruthy();
  expect(mockService.saveDaySetup).not.toHaveBeenCalled();
  await press('Take it out');
  expect(mockService.saveDaySetup.mock.calls[0]![3].exercises).toEqual([
    expect.objectContaining({ exercise_key: 'squat', change: 'left_out' }),
  ]);
  await wait(500);
  expect(screen.queryByLabelText(/^Squat/)).toBeNull();
});

test('an older server can’t prepare a day, so only the gym is left', async () => {
  const older = overviewFixture();
  delete older.day_setups;
  mockService.overview.mockResolvedValue(older);
  await open();
  expect(screen.queryByRole('button', { name: 'Tell your coach' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Choose a time for today' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add something' })).toBeNull();
});

test('always there: today’s workout is done, so it prepares the next one', async () => {
  const recent_workouts = [workoutFixture('2027-01-18')];
  mockService.overview.mockResolvedValue(overviewFixture({ recent_workouts }));
  keeps({ recent_workouts });
  await open();
  await press('Tell your coach');
  await say('Biceps curl 8 kg 3 sets of 10');
  expect(screen.getByText('Only for Wednesday. Your plan stays the same.')).toBeTruthy();
  await press('Add');
  expect(mockService.saveDaySetup.mock.calls[0]![2]).toBe('2027-01-20');
  expect(screen.getByText('Biceps curl added for Wednesday')).toBeTruthy();
});

test('always there: without a plan what is said starts a workout', async () => {
  mockService.overview.mockResolvedValue(overviewFixture({ plan: null }));
  await open();
  await press('Tell your coach');
  await say('Push ups 3 sets of 10');
  await press('Start workout');
  await wait(500);
  expect(training.training?.exercises.map((one) => [one.name, one.sets.length])).toEqual([
    ['Push-up', 3],
  ]);
  expect(training.training?.sessionId).toBeNull();
  expect(mockService.saveDaySetup).not.toHaveBeenCalled();
});

test('add something on a rest day: a walk in steps, then it can be changed and taken out', async () => {
  keeps();
  await open();
  fireEvent.press(screen.getByRole('tab', { name: 'Tomorrow' }));
  await press('Add something');
  await press('Walk');
  expect(screen.getByRole('radio', { name: 'Minutes' })).toBeTruthy();
  await press('More steps');
  await press('Add');
  expect(mockService.saveDaySetup.mock.calls[0]!.slice(2)).toEqual([
    '2027-01-19',
    expect.objectContaining({
      plan_session_id: null,
      exercises: [
        expect.objectContaining({
          exercise_key: 'walk_steps',
          measure: 'steps',
          target_amount: 5500,
        }),
      ],
    }),
  ]);
  expect(screen.getByText('Walk added')).toBeTruthy();
  await press(/^Walk, 1 set of 5,500 steps/);
  await press('Take it out');
  await wait(500);
  await press('Take it out');
  expect(mockService.saveDaySetup.mock.calls.at(-1)![3].exercises).toEqual([]);
});

test('add something of his own, counted his way', async () => {
  keeps();
  await open();
  await press('Add something');
  fireEvent.changeText(screen.getByLabelText('For example cricket with friends'), 'Cricket');
  await press('Add Cricket as your own');
  fireEvent.press(screen.getByRole('radio', { name: 'Reps' }));
  fireEvent.press(screen.getByRole('radio', { name: 'Minutes' }));
  await flush();
  await press('Add');
  expect(mockService.saveDaySetup.mock.calls[0]![3].exercises).toEqual([
    expect.objectContaining({ exercise_name: 'Cricket', measure: 'minutes', area: 'other' }),
  ]);
});

test('the task mic gets an offer for an exercise only, and the words come along', async () => {
  await open();
  const offerFor = mockVoice.setOffer.mock.calls.at(-1)![0] as VoiceOfferFor;
  expect(offerFor('Call the bank at 3')).toBeUndefined();
  expect(offerFor('Buy 2 bottles of milk')).toBeUndefined();
  const offer = offerFor('Bench press 45 kg 3 sets of 8');
  expect(offer).toMatchObject({ label: 'Add to my workout' });
  await act(async () => offer!.accept());
  await wait(500);
  expect(screen.getByText('You said: “Bench press 45 kg 3 sets of 8”')).toBeTruthy();
  expect(fake.native.start).not.toHaveBeenCalled();
  await press('Add');
  expect(mockService.saveDaySetup.mock.calls[0]![3].exercises).toEqual([
    expect.objectContaining({ exercise_key: 'bench_press', change: 'changed', load_grams: 45_000 }),
  ]);
});
