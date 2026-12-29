import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { ApiError } from '@/api';
import { fakeNative } from '@/features/voice/testSupport';
import { LifeProgramsTile, TodayProgramCard } from '../components/ProgramCards';
import {
  dayFixture,
  lastWeekFixture,
  overviewFixture,
  pastFixture,
  programFixture,
  programId,
  uuid,
} from '../testFixtures';
import { renderPrograms } from '../testSupport';
import type { ProgramsOverview } from '../types';
import { CheckInScreen } from './CheckInScreen';
import { HabitScreen } from './HabitScreen';
import { ProgramFormScreen } from './ProgramFormScreen';
import { ProgramHomeScreen } from './ProgramHomeScreen';
import { ProgramsScreen } from './ProgramsScreen';
import { WeekScreen } from './WeekScreen';

const mockService = {
  overview: jest.fn(),
  program: jest.fn(),
  week: jest.fn(),
  create: jest.fn(),
  edit: jest.fn(),
  act: jest.fn(),
  logDay: jest.fn(),
  remove: jest.fn(),
};
jest.mock('../data/service', () => ({
  get programsService() {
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
    usePathname: () => '/',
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
  routes: {
    app: { index: '/', life: '/life', notificationPermission: '/notification-permission' },
  },
  useSafeNavigation: () => ({ backOrReplace: mockBack }),
}));
jest.mock('../components/parts', () => ({
  ...jest.requireActual('../components/parts'),
  ProgramsTabBar: () => null,
}));
jest.mock('@/features/today/NativePicker', () => ({ NativePicker: () => null }));
let mockVoice = false;
let mockNative = fakeNative();
jest.mock('@/features/voice/availability', () => ({
  useVoiceAvailability: () => ({ enabled: mockVoice }),
  get defaultVoiceNative() {
    return mockNative.native;
  },
}));
let mockSeen = true;
jest.mock('@/features/voice/explainerStorage', () => ({
  voiceExplainerStorage: { read: async () => mockSeen, write: jest.fn(async () => undefined) },
}));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const nothingShown = () =>
  screen.queryAllByText(/./).length === 0 && screen.queryAllByLabelText(/./).length === 0;
const answer = (changes: Partial<ProgramsOverview> = {}) =>
  mockService.overview.mockResolvedValue(overviewFixture(changes));

beforeEach(() => {
  jest.clearAllMocks();
  for (const mock of Object.values(mockService)) mock.mockReset();
  jest.useFakeTimers({
    now: new Date('2027-01-18T19:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
  process.env.EXPO_PUBLIC_PROGRAMS_ENABLED = 'true';
  mockConnectivity = 'online';
  mockParams = {};
  mockVoice = false;
  mockSeen = true;
  mockNative = fakeNative();
  answer();
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_PROGRAMS_ENABLED;
});

describe('Today and Life cards', () => {
  it('shows and asks for nothing on Today while the switch is off', () => {
    delete process.env.EXPO_PUBLIC_PROGRAMS_ENABLED;
    renderPrograms(<TodayProgramCard />);
    expect(nothingShown()).toBe(true);
    expect(mockService.overview).not.toHaveBeenCalled();
  });

  it('opens the program from the Today card', async () => {
    renderPrograms(<TodayProgramCard />);
    fireEvent.press(await screen.findByRole('button', { name: /^13-week reset\. 3 of 7 done/ }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/programs/home');
  });

  it.each([
    ['no program', { current: null }],
    [
      'a paused program',
      { current: programFixture({ status: 'paused', loggable_days: [dayFixture()] }) },
    ],
  ])('keeps Today clean with %s', async (_name, changes) => {
    answer(changes);
    renderPrograms(<TodayProgramCard />);
    await waitFor(() => expect(mockService.overview).toHaveBeenCalled());
    await act(async () => undefined);
    expect(nothingShown()).toBe(true);
  });

  it('never shows a Programs problem on Today', async () => {
    mockService.overview.mockRejectedValue(new ApiError('network', 'down'));
    renderPrograms(<TodayProgramCard />);
    await waitFor(() => expect(mockRecover).toHaveBeenCalled());
    expect(nothingShown()).toBe(true);
  });

  it('invites from Life when there is no program', async () => {
    answer({ current: null });
    renderPrograms(<LifeProgramsTile />);
    fireEvent.press(await screen.findByRole('button', { name: /Start a plan you follow/ }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/programs');
  });

  it('disappears from Life when the server switch is off', async () => {
    mockService.overview.mockRejectedValue(
      new ApiError('http', 'off', { status: 404, code: 'programs_not_enabled' }),
    );
    renderPrograms(<LifeProgramsTile />);
    await waitFor(() => expect(mockRecover).toHaveBeenCalled());
    await waitFor(() => expect(nothingShown()).toBe(true));
  });
});

describe('Programs list', () => {
  it('allows one program at a time', async () => {
    renderPrograms(<ProgramsScreen />);
    fireEvent.press(await screen.findByRole('button', { name: /^Better sleep/ }));
    expect(screen.getByText('One program at a time')).toBeTruthy();
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    fireEvent.press(button('Open my program'));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/programs/home');
  });

  it('lets a finished program make room and lists past ones', async () => {
    answer({
      current: programFixture({ status: 'finished', loggable_days: [] }),
      past: [pastFixture({ name: 'Autumn plan' })],
    });
    renderPrograms(<ProgramsScreen />);
    fireEvent.press(await screen.findByRole('button', { name: /^Autumn plan/ }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({
      pathname: '/(app)/programs/week',
      params: { id: uuid(2) },
    });
    fireEvent.press(button(/^Reading habit/));
    expect(mockRouter.navigate).toHaveBeenLastCalledWith('/(app)/programs/form');
  });

  it('says so when offline and nothing is loaded', () => {
    mockConnectivity = 'offline';
    renderPrograms(<ProgramsScreen />);
    expect(screen.getByText('You’re offline')).toBeTruthy();
    expect(mockService.overview).not.toHaveBeenCalled();
  });
});

describe('New program and habits', () => {
  async function openBlank() {
    answer({ current: null });
    const view = renderPrograms(<ProgramsScreen />);
    fireEvent.press(await screen.findByRole('button', { name: /^Blank program/ }));
    view.show(<ProgramFormScreen />);
    return view;
  }

  it('goes back to the list when there is no draft', () => {
    renderPrograms(<ProgramFormScreen />);
    expect(screen.getByText('Redirect /(app)/programs')).toBeTruthy();
  });

  it('explains what is missing, then starts a program with its own habit', async () => {
    const view = await openBlank();
    fireEvent.press(button('Start program'));
    expect(screen.getByText('Give your program a name.')).toBeTruthy();
    expect(mockService.create).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByLabelText('Name'), 'My plan');

    view.show(<HabitScreen />);
    fireEvent.changeText(screen.getByLabelText('Name'), 'Stretch');
    fireEvent.press(screen.getByRole('checkbox', { name: 'Sunday' }));
    fireEvent.press(button('Add habit'));
    view.show(<ProgramFormScreen />);
    expect(screen.getByText('10 of 10 points')).toBeTruthy();

    // A retry after a lost answer uses the same key, so it can never make two programs.
    mockService.create
      .mockRejectedValueOnce(new ApiError('network', 'down'))
      .mockResolvedValueOnce(programFixture());
    fireEvent.press(button('Start program'));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    fireEvent.press(button('Start program'));
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(app)/programs/home'));
    const [first, second] = mockService.create.mock.calls;
    expect(first![2]).toBe(second![2]);
    expect(second![1]).toMatchObject({
      name: 'My plan',
      start_date: '2027-01-18',
      length_weeks: 4,
      timezone: 'America/New_York',
      habits: [{ name: 'Stretch', points: 10, weekdays: [1, 2, 3, 4, 5, 6] }],
    });
  });

  it('asks before throwing changes away', async () => {
    await openBlank();
    expect(mockLeave).toBeUndefined();
    fireEvent.changeText(screen.getByLabelText('Name'), 'My plan');
    act(() => mockLeave!({ data: { action: {} } }));
    expect(screen.getByText('Leave without saving?')).toBeTruthy();
  });

  it('shares points evenly when they do not add up to 10', async () => {
    answer({ current: programFixture({ status: 'upcoming', loggable_days: [] }) });
    const view = renderPrograms(<ProgramHomeScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Edit program' }));
    mockParams = { key: uuid(105) };
    view.show(<HabitScreen />);
    fireEvent.press(button('Increase points'));
    fireEvent.press(button('Done'));
    view.show(<ProgramFormScreen />);
    expect(screen.getByText('11 of 10 points')).toBeTruthy();
    fireEvent.press(button('Save changes'));
    expect(mockService.edit).not.toHaveBeenCalled();
    fireEvent.press(button('Share 10 points evenly'));
    expect(screen.getByText('10 of 10 points')).toBeTruthy();
    mockService.edit.mockResolvedValue(programFixture({ version: 2 }));
    fireEvent.press(button('Save changes'));
    await waitFor(() => expect(mockService.edit).toHaveBeenCalled());
    expect(mockService.edit.mock.calls[0]![2]).toMatchObject({ expected_version: 1 });
  });
});

describe('Program home', () => {
  it('marks a habit done only after the server confirms', async () => {
    let confirm!: (value: unknown) => void;
    mockService.logDay.mockReturnValue(new Promise((resolve) => (confirm = resolve)));
    renderPrograms(<ProgramHomeScreen />);
    expect(await screen.findByText('3 completed')).toBeTruthy();
    fireEvent.press(button('Mark Workout done'));
    await waitFor(() => expect(mockService.logDay).toHaveBeenCalledTimes(1));
    expect(mockService.logDay).toHaveBeenCalledWith('token', programId, '2027-01-18', {
      marks: [{ habit_id: uuid(102), is_done: true }],
      is_check_in: false,
      timezone: 'America/New_York',
    });
    expect(screen.getByText('3 completed')).toBeTruthy();
    await act(async () => confirm(programFixture({ loggable_days: [dayFixture([1, 2, 4, 6])] })));
    expect(await screen.findByText('4 completed')).toBeTruthy();
  });

  it('keeps the last confirmed day when a change fails', async () => {
    mockService.logDay.mockRejectedValue(new ApiError('network', 'down'));
    renderPrograms(<ProgramHomeScreen />);
    await screen.findByText('3 completed');
    fireEvent.press(button('Mark Workout done'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('3 completed')).toBeTruthy();
  });

  it('offers yesterday, and opens the check-in for that date', async () => {
    renderPrograms(<ProgramHomeScreen />);
    fireEvent.press(await screen.findByRole('button', { name: /^Fill in yesterday/ }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({
      pathname: '/(app)/programs/check-in',
      params: { date: '2027-01-17', mode: 'type' },
    });
  });

  it('pauses and resumes', async () => {
    const paused = programFixture({ status: 'paused', loggable_days: [], version: 2 });
    mockService.act.mockResolvedValueOnce(paused).mockResolvedValueOnce(programFixture());
    renderPrograms(<ProgramHomeScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Program options' }));
    fireEvent.press(button('Pause from today'));
    expect(await screen.findByText('Take the time you need')).toBeTruthy();
    fireEvent.press(button('Resume today'));
    await waitFor(() =>
      expect(mockService.act).toHaveBeenLastCalledWith('token', programId, 'resume', {
        timezone: 'America/New_York',
        expected_version: 2,
      }),
    );
  });

  it('ends and deletes only after a second question', async () => {
    mockService.act.mockResolvedValue(programFixture({ status: 'ended' }));
    mockService.remove.mockResolvedValue(undefined);
    renderPrograms(<ProgramHomeScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Program options' }));
    fireEvent.press(button('End program'));
    expect(mockService.act).not.toHaveBeenCalled();
    fireEvent.press(button('Keep it'));
    fireEvent.press(button('Program options'));
    fireEvent.press(button('Delete program'));
    // The sheet leaves first.
    expect(await screen.findByText(/This can’t be undone/)).toBeTruthy();
    expect(mockService.remove).not.toHaveBeenCalled();
    fireEvent.press(button('Delete everything'));
    await waitFor(() => expect(mockService.remove).toHaveBeenCalledWith('token', programId));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/(app)/programs'));
    expect(mockService.act).not.toHaveBeenCalled();
  });

  it('renders in dark mode', async () => {
    renderPrograms(<ProgramHomeScreen />, 'dark');
    expect(await screen.findByText('Still to do')).toBeTruthy();
  });
});

describe('Check your day', () => {
  it('saves what was typed for yesterday', async () => {
    mockParams = { date: '2027-01-17', mode: 'type' };
    mockService.logDay.mockResolvedValue(programFixture());
    renderPrograms(<CheckInScreen />);
    expect(await screen.findByText('Fill in yesterday')).toBeTruthy();
    fireEvent.press(button('Yes, Workout'));
    fireEvent.press(button('No, Phone away'));
    fireEvent.changeText(screen.getByLabelText(/What did you eat/), 'Rice and eggs');
    fireEvent.press(screen.getByRole('radio', { name: 'Okay' }));
    fireEvent.press(button('Save check-in'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const [, , date, body] = mockService.logDay.mock.calls[0]!;
    expect(date).toBe('2027-01-17');
    expect(body).toMatchObject({ food_note: 'Rice and eggs', mood: 'okay', is_check_in: true });
    expect(body.marks).toContainEqual({ habit_id: uuid(102), is_done: true });
    expect(body.marks).toContainEqual({ habit_id: uuid(107), is_done: false });
  });

  it('stays open with everything typed when saving fails', async () => {
    mockService.logDay.mockRejectedValue(new ApiError('network', 'down'));
    renderPrograms(<CheckInScreen />);
    fireEvent.changeText(await screen.findByLabelText(/What did you eat/), 'Soup');
    fireEvent.press(button('Save check-in'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Soup')).toBeTruthy();
  });

  it('has no microphone when voice is unavailable', async () => {
    mockParams = { mode: 'voice' };
    renderPrograms(<CheckInScreen />);
    expect(await screen.findByText('Check your day')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Say it/ })).toBeNull();
    expect(mockNative.native.start).not.toHaveBeenCalled();
  });

  it('turns spoken words into answers to check, and saves nothing by itself', async () => {
    mockVoice = true;
    mockParams = { mode: 'voice' };
    renderPrograms(<CheckInScreen />);
    await waitFor(() => expect(mockNative.native.start).toHaveBeenCalled());
    act(() => mockNative.emit.listening());
    expect(screen.getAllByText('Listening…').length).toBeGreaterThan(0);
    // A long pause changes nothing: the phone is told to wait for the whole limit.
    expect(mockNative.native.start).toHaveBeenCalledWith(
      expect.objectContaining({ maxDurationMs: 30_000, silenceTimeoutMs: 30_000 }),
    );
    act(() => mockNative.emit.partial('Did my workout'));
    act(() => void jest.advanceTimersByTime(12_000));
    expect(screen.getByText('Did my workout')).toBeTruthy();
    expect(screen.getByText('18s')).toBeTruthy();
    fireEvent.press(button('Done'));
    expect(mockNative.native.stop).toHaveBeenCalledTimes(1);
    act(() => {
      mockNative.emit.final('Did my workout, no phone away. Eggs for breakfast. Feeling good.');
      mockNative.emit.end('stopped');
    });
    expect(await screen.findByText(/^“Did my workout/)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Workout' })).toBeChecked();
    expect(screen.getByDisplayValue(/Eggs for breakfast/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Good' })).toBeTruthy();
    // Read and Protein were not mentioned, so they are asked, never guessed.
    const asked = screen.getByText('You didn’t say. Did you do these?');
    expect(asked).toBeTruthy();
    expect(button('Yes, Read')).toBeTruthy();
    expect(mockService.logDay).not.toHaveBeenCalled();
  });

  it('explains on-device speech before the first use', async () => {
    mockVoice = true;
    mockSeen = false;
    mockParams = { mode: 'voice' };
    renderPrograms(<CheckInScreen />);
    expect(await screen.findByText('Tell POS about your day')).toBeTruthy();
    expect(mockNative.native.requestPermissions).not.toHaveBeenCalled();
    fireEvent.press(button('Type it'));
    expect(await screen.findByLabelText(/What did you eat/)).toBeTruthy();
  });
});

describe('Week', () => {
  it('shows another week and can add the suggested reminder', async () => {
    mockService.week.mockResolvedValue(lastWeekFixture());
    mockService.edit.mockResolvedValue(programFixture({ version: 2 }));
    renderPrograms(<WeekScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'Week 2, completed' }));
    expect(await screen.findByText('Phone away was done 3 of 7 days')).toBeTruthy();
    fireEvent.press(button('Remind me at 9:45 PM'));
    await waitFor(() => expect(mockService.edit).toHaveBeenCalled());
    const body = mockService.edit.mock.calls[0]![2];
    expect(body.habits.find((habit: { id: string }) => habit.id === uuid(107))).toMatchObject({
      reminder_time: '21:45',
    });
  });

  it('shows a past program read-only, with delete', async () => {
    mockParams = { id: uuid(2) };
    mockService.program.mockResolvedValue(
      programFixture({ id: uuid(2), status: 'ended', current_week: lastWeekFixture() }),
    );
    renderPrograms(<WeekScreen />);
    expect(await screen.findByText('Phone away was done 3 of 7 days')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Remind me/ })).toBeNull();
    expect(within(screen.getByTestId('program-week')).getByText('Delete program')).toBeTruthy();
    mockService.remove.mockResolvedValue(undefined);
    fireEvent.press(button('Delete program'));
    fireEvent.press(button('Delete everything'));
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(app)/programs'));
    expect(mockService.program).toHaveBeenCalledTimes(1);
    expect(mockService.overview).toHaveBeenCalledTimes(2);
  });
});
