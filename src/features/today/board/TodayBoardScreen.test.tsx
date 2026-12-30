import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import type { SessionState } from '@/features/auth/session';
import { FocusProvider, useFocus } from '@/features/focus/FocusProvider';
import { focusFixture } from '@/features/focus/testFixtures';
import { FoodState, type FoodContext } from '@/features/food/FoodContext';
import {
  entryFixture,
  overviewFixture as foodFixture,
  settingsFixture,
  YESTERDAY,
} from '@/features/food/testFixtures';
import { waterFixture } from '@/features/water/testFixtures';
import { waterPreferences } from '@/features/water/data/preferences';
import { TrainingProvider } from '@/features/workout/TrainingProvider';
import { useTraining } from '@/features/workout/TrainingContext';
import { begin } from '@/features/workout/logic/training';
import {
  choiceFixture,
  overviewFixture,
  planFixture,
  workoutFixture,
} from '@/features/workout/testFixtures';
import { PlanningProvider } from '../PlanningProvider';
import type { PlanningService } from '../service';
import { todayFixture } from '../testFixtures';
import type { PlanItem, TodayBoard } from '../types';
import { todayPreferences } from './data/preferences';
import { TODAY, ZONE, at, boardFixture, doneAt, task } from './testFixtures';
import { TodayBoardScreen } from './TodayBoardScreen';

let mockAccount = 'account-0';
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({
    session: {
      getState: (): SessionState => ({
        status: 'signedIn',
        account: { accountId: mockAccount, onboardingRequired: false },
      }),
      clear: jest.fn(),
      refresh: jest.fn(),
    },
    getAccessCredential: () => 'token',
  }),
}));
jest.mock('@/features/auth/session', () => ({ useSession: () => ({ status: 'signedOut' }) }));
let mockConnectivity = 'online';
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => mockConnectivity,
}));
jest.mock('../time', () => ({
  ...jest.requireActual('../time'),
  resolveTimeZone: () => 'America/New_York',
}));
const mockNavigate = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ navigate: mockNavigate }),
    usePathname: () => '/',
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: async () => ({ authorization: 'notDetermined', canAskAgain: true }),
  },
}));
jest.mock('@/features/app-shell/ShellHeader', () => ({ ShellHeader: () => null }));
jest.mock('@/features/voice/VoiceEntryButton', () => ({
  useVoiceEntryAction: () => ({ available: false, open: jest.fn() }),
}));
jest.mock('@/features/programs/components/ProgramCards', () => ({ TodayProgramCard: () => null }));
const mockWater = { get: jest.fn(), setDay: jest.fn() };
jest.mock('@/features/water/data/service', () => ({
  get waterService() {
    return mockWater;
  },
}));
const mockWorkout = { overview: jest.fn(), changeDays: jest.fn(), saveRestNote: jest.fn() };
jest.mock('@/features/workout/data/service', () => ({
  get workoutService() {
    return mockWorkout;
  },
}));

let mockFood: FoodContext | undefined;
const mockFocus = { get: jest.fn(), save: jest.fn() };
jest.mock('@/features/focus/data/service', () => ({
  get focusService() {
    return mockFocus;
  },
}));

/** A tiny server: it keeps the items and answers like the real one. */
function server(items: PlanItem[], earlier: PlanItem[] = [], over: Partial<TodayBoard> = {}) {
  const all = new Map([...items, ...earlier].map((item) => [item.id, item]));
  const save = (id: string, change: Partial<PlanItem>) => {
    const item = { ...all.get(id)!, ...change, version: all.get(id)!.version + 1 };
    all.set(id, item);
    return item;
  };
  const service = {
    selectedDate: jest.fn(),
    today: jest.fn().mockResolvedValue({ ...todayFixture(), timezone: ZONE, local_date: TODAY }),
    get: jest.fn(),
    board: jest.fn(async () => {
      const list = [...all.values()];
      return boardFixture(
        list.filter((item) => item.scheduled_for_date === TODAY),
        list.filter((item) => item.scheduled_for_date < TODAY && !item.completed_at),
        over,
      );
    }),
    create: jest.fn(async (_token: string, body: Partial<PlanItem>) => {
      const item = task(body.title!, body);
      all.set(item.id, item);
      return item;
    }),
    complete: jest.fn(async (_token: string, id: string) =>
      save(id, { completed_at: doneAt, is_priority: false }),
    ),
    reopen: jest.fn(async (_token: string, id: string, body: { is_priority?: boolean }) =>
      save(id, { completed_at: null, is_priority: body.is_priority ?? false }),
    ),
    update: jest.fn(async (_token: string, id: string, { ...change }: Record<string, unknown>) => {
      delete change.expected_version;
      return save(id, change);
    }),
    remove: jest.fn(async (_token: string, item: PlanItem) => void all.delete(item.id)),
  };
  return { service, all };
}
/** The timer lives above every screen, so a test can start it from outside. */
let timer: ReturnType<typeof useFocus>;
let gym: ReturnType<typeof useTraining>;
const Timer = () => {
  timer = useFocus();
  gym = useTraining();
  return null;
};
const http = (status: number, code = 'x') => new ApiError('http', 'x', { status, code });

async function open(fake: ReturnType<typeof server>, mode: 'light' | 'dark' = 'light') {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference={mode}>
          <PlanningProvider
            account={mockAccount}
            service={fake.service as unknown as PlanningService}
          >
            <TrainingProvider>
              <FocusProvider>
                <Timer />
                <FoodState.Provider value={mockFood}>
                  <TodayBoardScreen />
                </FoodState.Provider>
              </FocusProvider>
            </TrainingProvider>
          </PlanningProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
  const view = render(tree());
  await pass(50);
  return { ...view, again: () => view.rerender(tree()) };
}
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const press = async (name: string | RegExp, role: 'button' | 'checkbox' | 'switch' = 'button') => {
  fireEvent.press(screen.getAllByRole(role, { name })[0]!);
  await pass(50);
};
const stage = () => within(screen.getByTestId('coach-stage'));
const list = () => within(screen.getByTestId('my-day'));

let account = 0;
beforeEach(() => {
  jest.clearAllMocks();
  mockFood = undefined;
  account += 1;
  mockAccount = `account-${account}`;
  mockConnectivity = 'online';
  mockWater.get.mockReset().mockResolvedValue(waterFixture([1]));
  mockWater.setDay
    .mockReset()
    .mockImplementation(async (_token, _date, glasses: Set<number>) =>
      waterFixture([...glasses].sort()),
    );
  mockWorkout.overview.mockReset().mockResolvedValue(overviewFixture({ plan: null }));
  process.env.EXPO_PUBLIC_WATER_ENABLED = 'true';
  process.env.EXPO_PUBLIC_WORKOUT_ENABLED = 'true';
  jest.useFakeTimers({ now: new Date(at('09:00')) });
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_WATER_ENABLED;
  delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED;
});

describe('food on Today', () => {
  const food = (over: Partial<FoodContext> = {}): FoodContext => ({
    off: false,
    overview: foodFixture(),
    today: TODAY,
    zone: ZONE,
    now: () => 17 * 60,
    entries: [
      entryFixture(1, 'greek-yogurt', 'lunch', { eaten_minute: 750 }),
      entryFixture(2, 'chicken-breast', 'dinner', { local_date: YESTERDAY }),
    ],
    waiting: { entries: [], deleted: [] },
    loading: false,
    offline: false,
    phoneFull: false,
    refresh: jest.fn(),
    add: jest.fn(),
    change: jest.fn(),
    remove: jest.fn(),
    retry: jest.fn(),
    saveSettings: jest.fn(),
    saveOwnFood: jest.fn(),
    deleteOwnFood: jest.fn(),
    saveMeal: jest.fn(),
    deleteMeal: jest.fn(),
    justAdded: [],
    shown: jest.fn(),
    ...over,
  });
  it('is a row, rays in the sun and a word from the coach', async () => {
    jest.setSystemTime(new Date(at('17:00')));
    mockFood = food();
    await open(server([]));
    expect(stage().getByText('85 g protein to go')).toBeTruthy();
    expect(list().getByText('25 of 110 g protein')).toBeTruthy();
    expect(screen.getByLabelText(/^Your sun\..*Food: 25 of 110 g protein/)).toBeTruthy();
    await press('Add food');
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: '/(app)/food/add',
      params: { say: '1' },
    });
  });
  it('is quiet for the whole day after “Not today”, also after a restart', async () => {
    jest.setSystemTime(new Date(at('17:00')));
    mockFood = food();
    const fake = server([]);
    const { unmount } = await open(fake);
    await press('Not today');
    expect(stage().queryByText('85 g protein to go')).toBeNull();
    expect(todayPreferences.get(mockAccount).quietFoodOn).toBe(TODAY);
    unmount();
    await open(fake);
    expect(stage().queryByText('85 g protein to go')).toBeNull();
  });
  it('is not there without goals, and can be hidden', async () => {
    mockFood = food({ overview: foodFixture({ settings: null }) });
    const { unmount } = await open(server([]));
    expect(screen.queryByText('Food')).toBeNull();
    unmount();
    mockFood = food({ overview: foodFixture({ settings: settingsFixture() }) });
    await open(server([]));
    expect(list().getByText('Food')).toBeTruthy();
    await act(async () => void (await todayPreferences.change(mockAccount, { hideFood: true })));
    expect(list().queryByText('Food')).toBeNull();
  });
  it('lands what was just added, once, with Undo', async () => {
    const entry = entryFixture(3, 'egg', 'lunch');
    mockFood = food({ entries: [entry], justAdded: [entry.id] });
    await open(server([]));
    expect(list().getByText('Nothing logged yet', { exact: true })).toBeTruthy();
    await pass(800);
    expect(mockFood.shown).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Added to lunch')).toBeTruthy();
    await press('Undo');
    expect(mockFood.remove).toHaveBeenCalledWith(entry.id);
  });
});

describe('the new Today', () => {
  it.each(['light', 'dark'] as const)(
    'shows one coach, the sun and one list in %s',
    async (mode) => {
      await open(server([task('Send the report', { is_priority: true }), task('Buy milk')]), mode);
      expect(stage().getByText('Send the report first')).toBeTruthy();
      expect(
        screen.getByLabelText('Your sun. 0 of 3 done. To do: 0 of 2 done. Water: 1 of 8 glasses'),
      ).toBeTruthy();
      expect(list().getByText('Buy milk')).toBeTruthy();
      expect(list().getByText('Water')).toBeTruthy();
      // Nothing is shown for parts that are not built yet.
      expect(screen.queryByText(/Food|Money|Weight|Focus/)).toBeNull();
    },
  );

  it('Done counts at once, is saved once, and Undo brings the priority back', async () => {
    const fake = server([task('Send the report', { is_priority: true }), task('Buy milk')]);
    await open(fake);
    let finish = () => undefined as void;
    const real = fake.service.complete.getMockImplementation()!;
    fake.service.complete.mockImplementationOnce(async (...args) => {
      await new Promise<void>((resolve) => (finish = resolve));
      return real(...args);
    });
    fireEvent.press(stage().getByRole('button', { name: 'Done' }));
    await pass(10);
    expect(list().getByRole('checkbox', { name: 'Not done yet: Send the report' })).toBeTruthy();
    expect(stage().getByText('Buy milk')).toBeTruthy();
    // A second tap while it saves sends nothing.
    fireEvent.press(list().getByRole('checkbox', { name: 'Not done yet: Send the report' }));
    await pass(10);
    expect(fake.service.reopen).not.toHaveBeenCalled();
    await act(async () => finish());
    await pass(1_000);
    expect(fake.service.complete).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/^Your sun\. 1 of 3 done/)).toBeTruthy();
    await press('Undo');
    expect(fake.service.reopen).toHaveBeenCalledWith('token', expect.any(String), {
      expected_version: 2,
      is_priority: true,
    });
    expect(stage().getByText('Send the report first')).toBeTruthy();
  });

  it.each([
    [http(503), 'That didn’t save. Please try again.'],
    [http(409, 'plan_item_version_conflict'), 'That changed somewhere else. This is the newest.'],
    [new ApiError('timeout', 'x'), 'I’m not sure that was saved. This is what is really there.'],
    [
      new ApiError('network', 'x'),
      'No signal, so nothing changed. Try again when you’re connected.',
    ],
  ])('a failed save is taken back and said plainly', async (error, words) => {
    const fake = server([task('Buy milk')]);
    await open(fake);
    fake.service.complete.mockRejectedValueOnce(error);
    fireEvent.press(stage().getByRole('button', { name: 'Done' }));
    await pass(100);
    expect(screen.getByText(words)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(list().getByRole('checkbox', { name: 'Done: Buy milk' })).toBeTruthy();
    // It asks the server what is really there.
    expect(fake.service.board.mock.calls.length).toBeGreaterThan(1);
  });

  it('without a signal it keeps the day on screen, sends nothing and says so', async () => {
    const fake = server([task('Buy milk')]);
    const view = await open(fake);
    mockConnectivity = 'offline';
    view.again();
    await pass(10);
    expect(screen.getByText('No signal. You see your day as it was last loaded.')).toBeTruthy();
    fireEvent.press(stage().getByRole('button', { name: 'Done' }));
    await pass(50);
    expect(fake.service.complete).not.toHaveBeenCalled();
    expect(screen.getByText(/^No signal, so nothing changed/)).toBeTruthy();
    const reads = fake.service.board.mock.calls.length;
    mockConnectivity = 'online';
    view.again();
    await pass(50);
    expect(fake.service.board.mock.calls.length).toBeGreaterThan(reads);
  });

  it('"Not now" sends nothing, waits an hour and then asks again', async () => {
    const fake = server([task('Buy milk')]);
    await open(fake);
    await press('Not now');
    expect(stage().queryByText('Buy milk')).toBeNull();
    expect(fake.service.update).not.toHaveBeenCalled();
    await pass(61 * 60_000);
    expect(stage().getByText('Buy milk')).toBeTruthy();
  });

  it('a task can be moved and moved back', async () => {
    const start = at('20:00');
    const fake = server([task('Call mom', { scheduled_start_at: start })]);
    await open(fake);
    await press(/^Call mom, /);
    await press(/^Tomorrow/);
    expect(fake.service.update).toHaveBeenLastCalledWith(
      'token',
      expect.any(String),
      expect.objectContaining({
        scheduled_for_date: '2027-01-19',
        scheduled_start_at: at('20:00', '2027-01-19'),
      }),
    );
    expect(screen.getByText(/^Call mom is moved to tomorrow, 8:00/)).toBeTruthy();
    await press('Undo');
    expect(fake.service.update).toHaveBeenLastCalledWith(
      'token',
      expect.any(String),
      expect.objectContaining({ scheduled_for_date: TODAY, scheduled_start_at: start }),
    );
    expect(list().getByText('Call mom')).toBeTruthy();
  });

  it('a removed task can come back with the same words and time', async () => {
    const fake = server([task('Call mom', { scheduled_start_at: at('20:00'), is_priority: true })]);
    await open(fake);
    await press(/^Call mom, /);
    await press('Delete');
    await pass(500);
    expect(screen.getByText('Delete “Call mom”?')).toBeTruthy();
    expect(fake.all.size).toBe(1);
    await press('Delete');
    expect(fake.all.size).toBe(0);
    expect(screen.getByText('Call mom is deleted')).toBeTruthy();
    await press('Undo');
    expect(fake.service.create).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({
        title: 'Call mom',
        scheduled_start_at: at('20:00'),
        is_priority: true,
      }),
      expect.any(String),
      { entrySource: 'manual' },
    );
    expect(list().getByText('Call mom')).toBeTruthy();
  });

  it('Edit item opens the screen people know, after the sheet has left', async () => {
    const item = task('Buy milk');
    await open(server([item]));
    await press(/^Buy milk, /);
    await press('Edit item');
    expect(mockNavigate).not.toHaveBeenCalled();
    await pass(500);
    expect(mockNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ id: item.id }) }),
    );
  });

  describe('from before', () => {
    const old = (title: string, day = '2027-01-15') =>
      task(title, { scheduled_for_date: day, scheduled_start_at: at('09:00', day) });

    it('nothing moves by itself; "Do it today" drops the old time', async () => {
      const fake = server([], [old('Fix the shelf')]);
      await open(fake);
      await press('1 from before');
      expect(fake.service.update).not.toHaveBeenCalled();
      await press('Do it today: Fix the shelf');
      expect(fake.service.update).toHaveBeenCalledWith(
        'token',
        expect.any(String),
        expect.objectContaining({ scheduled_for_date: TODAY, scheduled_start_at: null }),
      );
      expect(list().getByText('Fix the shelf')).toBeTruthy();
    });
    it('letting all go asks first and tells the truth when some fail', async () => {
      const fake = server([], [old('A'), old('B'), old('C')]);
      await open(fake);
      await press('3 from before');
      await press('Delete these 3');
      await pass(500);
      expect(screen.getByText('Delete these 3 tasks?')).toBeTruthy();
      expect(fake.service.remove).not.toHaveBeenCalled();
      fake.service.remove.mockRejectedValueOnce(http(503));
      await press('Delete');
      await pass(100);
      expect(screen.getByText(/^2 of 3 are gone/)).toBeTruthy();
      expect(screen.getByRole('button', { name: '1 from before' })).toBeTruthy();
    });
  });

  it('"I’m tired" changes nothing before Yes, and Undo puts everything back', async () => {
    const fake = server([task('Priority', { is_priority: true }), task('Milk'), task('Gift')]);
    await open(fake);
    await press('Why this?');
    await press('I’m tired');
    expect(screen.getAllByText('moves to tomorrow')).toHaveLength(2);
    expect(fake.service.update).not.toHaveBeenCalled();
    await press('Yes, change my day');
    await pass(100);
    expect(fake.service.update).toHaveBeenCalledTimes(2);
    expect(list().queryByText('Milk')).toBeNull();
    await press('Undo');
    await pass(100);
    expect(list().getByText('Milk')).toBeTruthy();
    expect(list().getByText('Gift')).toBeTruthy();
  });

  it('a glass of water is one tap, with Undo', async () => {
    await open(server([task('Buy milk')]));
    await press('Add a glass of water');
    expect(mockWater.setDay).toHaveBeenCalledTimes(1);
    expect(list().getByText('2 of 8 glasses')).toBeTruthy();
    await press('Undo');
    expect(list().getByText('1 of 8 glasses')).toBeTruthy();
  });

  it('asking for reminders closes the sheet before the permission page opens', async () => {
    process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
    await open(server([task('Buy milk')]));
    await press(/^Water, 1 of 8/);
    await pass(1_000);
    await press('Yes, remind me');
    expect(screen.queryByText('Want a small reminder when you fall behind?')).toBeNull();
    expect(mockNavigate).not.toHaveBeenCalled();
    await pass(500);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  });

  it('one broken part never hides the others', async () => {
    mockWater.get.mockRejectedValue(http(503));
    await open(server([task('Buy milk')]));
    expect(stage().getByText('Buy milk')).toBeTruthy();
    expect(list().getByText('Could not load. Nothing is lost.')).toBeTruthy();
    mockWater.get.mockResolvedValue(waterFixture([1, 2]));
    await press('Try again to load Water');
    expect(list().getByText('2 of 8 glasses')).toBeTruthy();
  });

  it('when the tasks cannot load, it says so and invents nothing', async () => {
    const fake = server([task('Buy milk')]);
    fake.service.board.mockRejectedValueOnce(http(503));
    await open(fake);
    expect(screen.getByText('Your day couldn’t load')).toBeTruthy();
    expect(screen.queryByTestId('coach-stage')).toBeNull();
    expect(list().getByText('Water')).toBeTruthy();
    await press('Try again');
    expect(stage().getByText('Buy milk')).toBeTruthy();
  });

  it('shows today’s workout, and counts it only when it is really done', async () => {
    mockWorkout.overview.mockResolvedValue(overviewFixture({ plan: planFixture() }));
    const view = await open(server([task('Buy milk')]));
    const name = planFixture().sessions[0]!.name;
    expect(list().getByText(name)).toBeTruthy();
    expect(screen.getByLabelText(/^Your sun\. 0 of 2 done/)).toBeTruthy();
    view.unmount();
    mockAccount += '-done';
    mockWorkout.overview.mockResolvedValue(
      overviewFixture({ plan: planFixture(), recent_workouts: [workoutFixture(TODAY)] }),
    );
    await open(server([task('Buy milk')]));
    expect(screen.getByLabelText(/^Your sun\. 1 of 3 done.*Training/)).toBeTruthy();
  });

  it('a workout that is going on comes first and opens with one tap', async () => {
    const plan = planFixture();
    const overview = overviewFixture({ plan });
    mockWorkout.overview.mockResolvedValue(overview);
    await open(server([task('Buy milk')]));
    act(() =>
      gym.start(
        begin(plan.sessions[1]!, {
          facts: overview,
          today: TODAY,
          unit: 'kg',
          id: '0f8fad5b-d9cb-469f-a165-70867728950e',
          now: Date.now(),
          zone: 'America/New_York',
          restSeconds: 90,
          takesTurn: false,
        }),
      ),
    );
    await pass(50);
    // The plan's own workout waits: only one training row at a time.
    expect(list().queryByText(plan.sessions[0]!.name)).toBeNull();
    await press(`Go on with ${plan.sessions[1]!.name}`);
    expect(mockNavigate).toHaveBeenCalledWith('/(app)/workout/training');
    act(() => gym.discard());
    await pass(50);
    expect(list().getByText(plan.sessions[0]!.name)).toBeTruthy();
  });

  describe('the coach talks about training', () => {
    const plan = planFixture();
    const done = workoutFixture(TODAY);
    it('starts today’s workout from the card', async () => {
      mockWorkout.overview.mockResolvedValue(overviewFixture({ plan }));
      await open(server([]));
      expect(stage().getByText('Upper body')).toBeTruthy();
      await press('Start');
      expect(gym.training?.name).toBe('Upper body');
      expect(mockNavigate).toHaveBeenCalledWith('/(app)/workout/training');
      await pass(500);
      await press('Go on');
      expect(mockNavigate).toHaveBeenCalledTimes(2);
    });
    it('moves it to another day with an undo, and says when that failed', async () => {
      mockWorkout.overview.mockResolvedValue(overviewFixture({ plan }));
      await open(server([]));
      await press('Not today');
      mockWorkout.changeDays.mockResolvedValue(
        overviewFixture({
          plan,
          day_choices: [choiceFixture(TODAY, 'moved'), choiceFixture('2027-01-19', 'added')],
        }),
      );
      await press('Move it to tomorrow');
      await pass(500);
      expect(screen.getByText('Moved to tomorrow')).toBeTruthy();
      expect(stage().queryByText('Upper body')).toBeNull();
      mockWorkout.changeDays.mockRejectedValue(new ApiError('network', 'x'));
      await press('Undo');
      expect(mockWorkout.changeDays.mock.calls.at(-1)![2]).toEqual([
        { local_date: TODAY, choice: null },
        { local_date: '2027-01-19', choice: null },
      ]);
      expect(screen.getByText(/No signal/)).toBeTruthy();
    });
    it('"Keep it today" waits an hour, and hidden training stays quiet', async () => {
      mockWorkout.overview.mockResolvedValue(overviewFixture({ plan }));
      await open(server([]));
      await press('Not today');
      await press('Keep it today');
      expect(screen.getByText('Okay. I ask again in an hour')).toBeTruthy();
      expect(stage().queryByText('Upper body')).toBeNull();
      act(() => void todayPreferences.change(mockAccount, { hideTraining: true }));
      await pass(3_700_000);
      expect(stage().queryByText('Upper body')).toBeNull();
    });
    it('a finished workout can be seen, and a rest day takes one tap', async () => {
      mockWorkout.overview.mockResolvedValue(
        overviewFixture({
          plan,
          recent_workouts: [{ ...done, finished_at: new Date().toISOString() }],
        }),
      );
      const view = await open(server([]));
      expect(stage().getByText('Upper body is done')).toBeTruthy();
      await press('See what I did');
      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: '/(app)/workout/details',
        params: { id: done.id },
      });
      view.unmount();
      mockAccount += '-rest';
      const resting = planFixture({ schedules: [{ from_date: '2027-01-04', weekdays: [3] }] });
      const recent = [workoutFixture('2027-01-13')];
      const overview = overviewFixture({ plan: resting, recent_workouts: recent });
      mockWorkout.overview.mockResolvedValue(overview);
      await open(server([]));
      expect(stage().getByText('Rest today')).toBeTruthy();
      await press('Tell the coach');
      const rest = { local_date: TODAY, feeling: 'very_sore' as const, note: null };
      mockWorkout.saveRestNote.mockResolvedValue({ ...overview, rest_notes: [rest] });
      await press('Very sore');
      expect(mockWorkout.saveRestNote).toHaveBeenCalledWith('token', expect.any(String), rest);
      await pass(500);
      expect(screen.getByText('Noted. Take it easy next time')).toBeTruthy();
      expect(stage().queryByText('Rest today')).toBeNull();
    });
  });

  it('what is hidden is gone from the list, the sun and the coach', async () => {
    await open(server([]));
    expect(stage().getByText(/Drink a glass of water|Your day is open/)).toBeTruthy();
    await press('Choose what Today shows');
    await press('Water', 'switch');
    await press('Your sun', 'switch');
    expect(waterPreferences.get(mockAccount).hidden).toBe(true);
    expect(todayPreferences.get(mockAccount).hideSun).toBe(true);
    await press('Done');
    expect(screen.queryByTestId('sun-card')).toBeNull();
    expect(screen.queryByText('Water', { includeHiddenElements: false })).toBeNull();
    expect(stage().getByText('Your day is open')).toBeTruthy();
  });

  it('a first day asks what matters and opens the four questions', async () => {
    mockWater.get.mockResolvedValue(
      waterFixture([], {
        days: waterFixture().days.map((day) => ({ ...day, filled_count: 0 })),
        has_history: false,
      }),
    );
    await open(server([]));
    expect(stage().getByText('What do you want help with first?')).toBeTruthy();
    await press('My training');
    expect(mockNavigate).toHaveBeenCalledWith('/(app)/workout/questions');
  });

  it('a long list starts short', async () => {
    await open(server(Array.from({ length: 12 }, (_, index) => task(`Task ${index}`))));
    await press('Show 6 more');
    expect(list().getAllByRole('checkbox')).toHaveLength(12);
  });

  it('an account that may only look gets no buttons that would fail', async () => {
    await open(server([task('Buy milk')], [], { actions: ['plan_item.view'] }));
    expect(stage().queryByRole('button', { name: 'Done' })).toBeNull();
    expect(
      list().getByRole('checkbox', { name: 'Done: Buy milk' }).props.accessibilityState.disabled,
    ).toBe(true);
    await press(/^Buy milk, /);
    expect(screen.queryByRole('button', { name: 'Edit item' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('asks again when a new day begins', async () => {
    jest.setSystemTime(new Date(at('23:59')));
    const fake = server([task('Buy milk')]);
    await open(fake);
    const reads = fake.service.board.mock.calls.length;
    await pass(2 * 60_000);
    await waitFor(() => expect(fake.service.board.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.getByText('A new day has started. Loading it now.')).toBeTruthy();
  });
});

describe('Focus on Today', () => {
  const report = task('Send the report');
  beforeEach(() => {
    process.env.EXPO_PUBLIC_FOCUS_ENABLED = 'true';
    mockFocus.get.mockReset().mockResolvedValue(
      focusFixture({
        rounds: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            title: report.title,
            plan_item_id: report.id,
            local_date: TODAY,
            started_at: at('08:00'),
            ended_at: at('08:25'),
            focused_seconds: 1500,
            planned_minutes: 25,
          },
        ],
      }),
    );
  });
  afterEach(() => delete process.env.EXPO_PUBLIC_FOCUS_ENABLED);

  it('starts from a task, shows the running timer and the minutes a task already has', async () => {
    await open(server([report]));
    expect(list().getByText('Any time · 25 min of focus')).toBeTruthy();
    expect(list().queryByText('Focus')).toBeNull();
    await press(/^Send the report/);
    await press('Focus on this');
    // The sheet leaves first.
    expect(mockNavigate).not.toHaveBeenCalled();
    await pass(500);
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/(app)/focus',
      params: { item: report.id },
    });
    act(() => timer.start({ what: report.title, itemId: report.id }, 25));
    await pass(50);
    expect(list().getByText('Send the report · 25 min left')).toBeTruthy();
    await press('Open Focus');
    expect(mockNavigate).toHaveBeenLastCalledWith('/(app)/focus');
    // One timer at a time.
    await press(/^Send the report, /);
    expect(screen.queryByRole('button', { name: 'Focus on this' })).toBeNull();
  });

  it('is not there and asks nothing while it is off', async () => {
    delete process.env.EXPO_PUBLIC_FOCUS_ENABLED;
    await open(server([report]));
    expect(list().getByText('Any time')).toBeTruthy();
    await press(/^Send the report/);
    expect(screen.queryByRole('button', { name: 'Focus on this' })).toBeNull();
    expect(mockFocus.get).not.toHaveBeenCalled();
  });
});
