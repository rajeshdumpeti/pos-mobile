import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/api';
import { LifeWorkoutTile } from '../components/LifeWorkoutTile';
import { draftFromPlan } from '../logic/draft';
import { ownPlan } from '../logic/planMaker';
import { entryFixture, overviewFixture, planFixture, uuid, workoutFixture } from '../testFixtures';
import { renderWorkout } from '../testSupport';
import { ExercisesScreen } from './ExercisesScreen';
import { PlanScreen } from './PlanScreen';
import { QuestionsScreen } from './QuestionsScreen';
import { SessionScreen } from './SessionScreen';
import { WorkoutHomeScreen } from './WorkoutHomeScreen';

const mockService = {
  overview: jest.fn(),
  savePlan: jest.fn(),
  deletePlan: jest.fn(),
  signUpUnit: jest.fn(),
};
jest.mock('../data/service', () => ({
  get workoutService() {
    return mockService;
  },
}));
const mockRecover = jest.fn().mockResolvedValue(undefined);
jest.mock('@/features/today/PlanningProvider', () => ({
  planningRoot: ['daily-planning'],
  usePlanning: () => ({
    account: 'account-a',
    credential: () => 'token',
    current: () => true,
    recover: mockRecover,
  }),
}));
let mockConnectivity = 'online';
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => mockConnectivity,
}));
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
    useNavigation: () => ({ dispatch: jest.fn() }),
    useLocalSearchParams: () => mockParams,
    useIsFocused: () => true,
    Redirect: ({ href }: { href: string }) => <Text>{`Redirect ${href}`}</Text>,
  };
});
let mockLeave: ((event: { data: { action: object } }) => void) | undefined;
jest.mock('expo-router/react-navigation', () => ({
  usePreventRemove: (on: boolean, callback: typeof mockLeave) => {
    mockLeave = on ? callback : undefined;
  },
}));
const mockBack = jest.fn();
jest.mock('@/navigation', () => ({
  routes: { app: { index: '/', life: '/life' } },
  useSafeNavigation: () => ({ backOrReplace: mockBack }),
}));
jest.mock('@/features/app-shell/LifeTabBar', () => ({ LifeTabBar: () => null }));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const http = (status: number, code: string) =>
  new ApiError('http', 'Request failed.', { status, code, requestId: 'req-7' });

beforeEach(() => {
  jest.clearAllMocks();
  for (const mock of Object.values(mockService)) mock.mockReset();
  jest.useFakeTimers({
    now: new Date('2027-01-18T19:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'true';
  mockConnectivity = 'online';
  mockParams = {};
  mockService.overview.mockResolvedValue(overviewFixture());
  mockService.signUpUnit.mockResolvedValue('kg');
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED;
});

describe('Life card', () => {
  it('says what today holds and opens Workout', async () => {
    renderWorkout(<LifeWorkoutTile />);
    fireEvent.press(await screen.findByRole('button', { name: /^Workout, Today: Upper body/ }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/workout');
  });

  it('disappears when the server has Workout off', async () => {
    mockService.overview.mockRejectedValue(http(404, 'workout_not_enabled'));
    renderWorkout(<LifeWorkoutTile />);
    await waitFor(() => expect(screen.queryByLabelText('Loading Workout')).toBeNull());
    expect(screen.queryByText('Workout')).toBeNull();
  });

  it('explains missing signal without asking the server', () => {
    mockConnectivity = 'offline';
    renderWorkout(<LifeWorkoutTile />);
    expect(screen.getByText('No signal. Connect to see your plan.')).toBeTruthy();
    expect(mockService.overview).not.toHaveBeenCalled();
  });
});

describe('Workout home', () => {
  it('offers two ways to begin when there is no plan', async () => {
    mockService.overview.mockResolvedValue(overviewFixture({ plan: null }));
    renderWorkout(<WorkoutHomeScreen />);
    await screen.findByText('Let’s set up your training');
    press('Make me a plan');
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/workout/questions');
    press('I have my own plan, Add your days and exercises');
    press('Push, Pull, Legs, 3 days a week');
    expect(mockRouter.navigate).toHaveBeenLastCalledWith('/(app)/workout/plan');
  });

  it.each(['light', 'dark'] as const)(
    'shows today, the week and the exercises in %s',
    async (mode) => {
      renderWorkout(<WorkoutHomeScreen />, mode);
      expect(await screen.findByLabelText('0 of 3 workouts this week')).toBeTruthy();
      expect(screen.getByLabelText('Monday, today: planned')).toBeTruthy();
      expect(screen.getByLabelText('Tuesday: rest day')).toBeTruthy();
      expect(
        screen.getByLabelText('Bench press, 3 sets of 12 reps, 40 kilograms, First time'),
      ).toBeTruthy();
      fireEvent.press(screen.getByRole('tab', { name: 'Tomorrow' }));
      expect(
        screen.getByText('Rest is part of the plan. You can still add something.'),
      ).toBeTruthy();
    },
  );

  it('shows what was really done, and an undone exercise never as zero', async () => {
    const skipped = entryFixture([null, null, null], null, {
      exercise_key: 'plank',
      exercise_name: 'Plank',
      measure: 'seconds',
      is_skipped: true,
    });
    mockService.overview.mockResolvedValue(
      overviewFixture({
        recent_workouts: [
          workoutFixture('2027-01-18', { entries: [entryFixture([12, 12, null]), skipped] }),
        ],
      }),
    );
    renderWorkout(<WorkoutHomeScreen />);
    expect(await screen.findByText('Upper body is done')).toBeTruthy();
    expect(screen.getByText('40 kg × 12, 12')).toBeTruthy();
    expect(screen.getByText('Not done')).toBeTruthy();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
  });

  it('keeps the plan on the screen when the signal goes away', async () => {
    const view = renderWorkout(<WorkoutHomeScreen />);
    await screen.findByLabelText('0 of 3 workouts this week');
    mockConnectivity = 'offline';
    view.show(<WorkoutHomeScreen />);
    expect(screen.getByText('No signal. This is what you last saw here.')).toBeTruthy();
    expect(screen.getByLabelText('0 of 3 workouts this week')).toBeTruthy();
  });

  it('says calmly that there is no signal when nothing was loaded yet', () => {
    mockConnectivity = 'offline';
    renderWorkout(<WorkoutHomeScreen />);
    expect(screen.getByText('No signal')).toBeTruthy();
  });

  it('offers another try and a support ID when the server has a problem', async () => {
    mockService.overview.mockRejectedValueOnce(http(503, 'dependency_unavailable'));
    renderWorkout(<WorkoutHomeScreen />);
    expect(await screen.findByText('We can’t load your workouts')).toBeTruthy();
    expect(screen.getByText('Support ID: req-7')).toBeTruthy();
    press('Try again');
    expect(await screen.findByLabelText('0 of 3 workouts this week')).toBeTruthy();
  });

  it('goes back to Life when the server has Workout off', async () => {
    mockService.overview.mockRejectedValue(http(404, 'workout_not_enabled'));
    renderWorkout(<WorkoutHomeScreen />);
    expect(await screen.findByText('Redirect /life')).toBeTruthy();
  });
});

describe('four questions', () => {
  /** One tap answers and goes on by itself. */
  const answer = async (name: string) => {
    press(name);
    await act(async () => void jest.advanceTimersByTime(340));
  };
  const answerAll = async () => {
    await answer('Get stronger, Lift heavier');
    await answer('4 days, If you train often');
    await answer('At home, With dumbbells');
    await answer('No, I am new, We start very light');
  };

  it('makes a plan in the units chosen at sign-up', async () => {
    mockService.overview.mockResolvedValue(overviewFixture({ plan: null }));
    mockService.signUpUnit.mockResolvedValue('lb');
    const view = renderWorkout(<QuestionsScreen />);
    await waitFor(() => expect(mockService.signUpUnit).toHaveBeenCalled());
    await act(async () => undefined);
    await answerAll();
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/workout/plan');
    expect(view.draft()).toMatchObject({ mode: 'new', unit: 'lb', weekdays: [1, 2, 4, 5] });
    expect(mockService.savePlan).not.toHaveBeenCalled();
  });

  it('goes back one question and keeps the answer', async () => {
    renderWorkout(<QuestionsScreen />);
    await answer('Get stronger, Lift heavier');
    expect(screen.getByText('How many days a week?')).toBeTruthy();
    press('Back from Make me a plan');
    const kept = button('Get stronger, Lift heavier');
    expect(kept.props.accessibilityState.selected).toBe(true);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('replaces an existing plan only as "start over"', async () => {
    const view = renderWorkout(<QuestionsScreen />);
    await act(async () => undefined);
    await answerAll();
    expect(view.draft()).toMatchObject({ mode: 'again', version: 1, unit: 'kg' });
  });
});

describe('the plan', () => {
  const open = async (draft = draftFromPlan(planFixture())) => {
    const view = renderWorkout(<PlanScreen />);
    act(() => view.begin(draft));
    await act(async () => undefined);
    return view;
  };

  it('goes home when there is nothing to show', () => {
    renderWorkout(<PlanScreen />);
    expect(screen.getByText('Redirect /(app)/workout')).toBeTruthy();
  });

  it('saves once, even with a double tap, and goes home', async () => {
    mockService.savePlan.mockResolvedValue(overviewFixture());
    await open(ownPlan('full_body', 'kg'));
    const save = button('Use this plan');
    fireEvent.press(save);
    fireEvent.press(save);
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(app)/workout'));
    expect(mockService.savePlan).toHaveBeenCalledTimes(1);
    expect(mockService.savePlan.mock.calls[0][1]).toMatchObject({
      timezone: 'America/New_York',
      expected_version: null,
      source: 'own',
      weekdays: [1, 3, 5],
    });
  });

  it('says what is missing before it saves', async () => {
    await open(ownPlan('empty', 'kg'));
    press('Use this plan');
    expect(screen.getByText('Add an exercise to Workout A, or remove it.')).toBeTruthy();
    expect(mockService.savePlan).not.toHaveBeenCalled();
  });

  it('keeps every change when saving fails, and the next tap works', async () => {
    mockService.savePlan
      .mockRejectedValueOnce(new ApiError('network', 'Offline.'))
      .mockResolvedValueOnce(overviewFixture());
    await open();
    fireEvent.press(screen.getByRole('checkbox', { name: 'Saturday' }));
    press('Save changes');
    expect(
      await screen.findByText('No signal. Nothing is lost. Try again when you are back online.'),
    ).toBeTruthy();
    expect(
      screen.getByRole('checkbox', { name: 'Saturday' }).props.accessibilityState.checked,
    ).toBe(true);
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    press('Save changes');
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalled());
    expect(mockService.savePlan.mock.calls[1][1].weekdays).toEqual([1, 3, 5, 6]);
  });

  it('opens the newest plan when another phone changed it', async () => {
    mockService.savePlan.mockRejectedValue(http(409, 'workout_version_conflict'));
    const view = await open();
    fireEvent.press(screen.getByRole('checkbox', { name: 'Saturday' }));
    mockService.overview.mockResolvedValue(
      overviewFixture({
        plan: planFixture({
          version: 2,
          schedules: [{ from_date: '2027-01-18', weekdays: [2, 4] }],
        }),
      }),
    );
    press('Save changes');
    fireEvent.press(await screen.findByRole('button', { name: 'Open the newest' }));
    expect(view.draft()).toMatchObject({ version: 2, weekdays: [2, 4] });
  });

  it('asks before changes are lost, and only then', async () => {
    await open();
    expect(mockLeave).toBeUndefined();
    fireEvent.press(screen.getByRole('checkbox', { name: 'Saturday' }));
    act(() => mockLeave!({ data: { action: {} } }));
    expect(screen.getByText('Leave without saving?')).toBeTruthy();
    press('Keep editing');
    expect(screen.queryByText('Leave without saving?')).toBeNull();
  });

  it('does not leave the old plan waiting behind a new one', async () => {
    await open();
    press('Let the coach make a new one');
    expect(mockRouter.replace).toHaveBeenCalledWith('/(app)/workout/questions');
  });

  it('deletes the plan only after a second tap, and says the history stays', async () => {
    mockService.deletePlan.mockResolvedValue(overviewFixture({ plan: null }));
    mockService.overview.mockResolvedValue(
      overviewFixture({ recent_workouts: [workoutFixture('2027-01-15')] }),
    );
    await open();
    press('Delete this plan');
    expect(mockService.deletePlan).not.toHaveBeenCalled();
    expect(screen.getByText(/Every workout you did stays in your history/)).toBeTruthy();
    press('Delete');
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalled());
    expect(mockService.deletePlan).toHaveBeenCalledWith('token', 'America/New_York', 1);
  });
});

describe('one workout of the plan', () => {
  const open = async (screenToShow = <SessionScreen />) => {
    mockParams = { key: uuid(11) };
    const view = renderWorkout(screenToShow);
    act(() => view.begin(draftFromPlan(planFixture())));
    await act(async () => undefined);
    return view;
  };
  const first = (view: Awaited<ReturnType<typeof open>>) => view.draft()!.sessions[0]!;

  it('changes sets, reps and weight only after Save, and refuses nonsense', async () => {
    const view = await open();
    press('Bench press, 3 sets of 12 reps, start with 40 kilograms');
    fireEvent.changeText(screen.getByLabelText('kg to start with'), '4x');
    press('Save');
    expect(screen.getByText('Check the weight. Use a number like 42.5.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('kg to start with'), '42,5');
    fireEvent.changeText(screen.getByLabelText('reps in each set'), '0');
    press('Save');
    expect(screen.getByText('Use a whole number from 1 to 1000.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('reps in each set'), '8');
    press('More sets');
    expect(first(view).exercises[0]).toMatchObject({ sets: 3, target: 12 });
    press('Save');
    expect(first(view).exercises[0]).toMatchObject({ sets: 4, target: 8, loadGrams: 42_500 });
  });

  it('brings a removed exercise back with one tap', async () => {
    const view = await open();
    press(/^Bench press/);
    press('Remove');
    expect(await screen.findByText('Remove Bench press?')).toBeTruthy();
    expect(first(view).exercises).toHaveLength(1);
    press('Remove');
    expect(first(view).exercises).toHaveLength(0);
    press('Undo');
    expect(first(view).exercises).toHaveLength(1);
  });

  it('closes quietly after the whole workout was removed', async () => {
    mockParams = { key: uuid(11) };
    const view = renderWorkout(<SessionScreen />);
    act(() => view.begin(draftFromPlan(planFixture())));
    view.show(<SessionScreen key="opened" />);
    press('Remove this workout');
    expect(view.draft()!.sessions).toHaveLength(3);
    press('Remove');
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(view.draft()!.sessions).toHaveLength(2);
    expect(screen.queryByText(/^Redirect/)).toBeNull();
  });

  it('adds and takes out exercises, and protects the ones that were there', async () => {
    const view = await open(<ExercisesScreen />);
    expect(screen.getByRole('checkbox', { name: /^Bench press/ }).props.accessibilityState).toEqual(
      {
        checked: true,
        disabled: true,
      },
    );
    fireEvent.press(screen.getByRole('checkbox', { name: 'Push-up, Chest' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Seated row, Back' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Push-up, Chest' }));
    expect(first(view).exercises.map((item) => item.key)).toEqual(['bench_press', 'seated_row']);
    expect(button('Done, 1 exercise added')).toBeTruthy();
  });

  it('lets people write their own exercise and say how they count it', async () => {
    const view = await open(<ExercisesScreen />);
    fireEvent.changeText(screen.getByLabelText('Search, or write your own'), 'bench PRESS');
    expect(screen.queryByText(/^Add “/)).toBeNull();
    fireEvent.changeText(screen.getByLabelText('Search, or write your own'), ' Rope  climb ');
    press('Add Rope climb as your own exercise');
    press('Seconds, Like a plank');
    expect(first(view).exercises[1]).toMatchObject({
      name: 'Rope climb',
      measure: 'seconds',
      area: 'other',
      loadGrams: null,
    });
  });
});
