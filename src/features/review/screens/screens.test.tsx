import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import type { SessionState } from '@/features/auth/session';
import { FoodState, type FoodContext } from '@/features/food/FoodContext';
import { foodService } from '@/features/food/data/service';
import { entryFixture, overviewFixture } from '@/features/food/testFixtures';
import { PlanningProvider } from '@/features/today/PlanningProvider';
import type { PlanningService } from '@/features/today/service';
import type { PlanItem } from '@/features/today/types';
import { waterService } from '@/features/water/data/service';
import { waterFixture } from '@/features/water/testFixtures';
import { reviewService } from '../data/service';
import { MONDAY, answersFixture, task, weekFixture } from '../testFixtures';
import type { ReviewWeek } from '../types';
import { PicturesScreen } from './PicturesScreen';
import { ReviewScreen } from './ReviewScreen';

jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({
    session: {
      getState: (): SessionState => ({
        status: 'signedIn',
        account: { accountId: 'account', onboardingRequired: false },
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
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ navigate: mockNavigate, back: mockBack, canGoBack: () => true }),
    usePathname: () => '/review',
    useIsFocused: () => true,
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    Redirect: ({ href }: { href: string }) => {
      const { Text: Words } = jest.requireActual('react-native');
      return <Words>{`to ${href}`}</Words>;
    },
  };
});
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

/** The server: it keeps the answers, as the real one does. */
let stored: ReviewWeek;
const plans = {
  update: jest.fn(),
  create: jest.fn(),
  remove: jest.fn(),
  complete: jest.fn(),
  reopen: jest.fn(),
};
const spies = {
  week: jest.spyOn(reviewService, 'week'),
  changeWeek: jest.spyOn(reviewService, 'changeWeek'),
  changeDay: jest.spyOn(reviewService, 'changeDay'),
  leaveOut: jest.spyOn(reviewService, 'leaveOut'),
  water: jest.spyOn(waterService, 'setDay'),
};
const flags = ['REVIEW', 'WATER', 'FOCUS'].map((name) => `EXPO_PUBLIC_${name}_ENABLED`);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-01-24T20:00:00-05:00') });
  jest.clearAllMocks();
  mockConnectivity = 'online';
  mockParams = {};
  for (const flag of flags) process.env[flag] = 'true';
  stored = weekFixture();
  spies.week.mockImplementation(async (_token, start) =>
    start === stored.week_start ? stored : weekFixture({ week_start: start, tasks: [] }),
  );
  spies.changeWeek.mockImplementation(async (_token, _start, _zone, changes) => {
    const { is_reviewed: reviewed, change, reason, ...rest } = changes;
    stored = {
      ...stored,
      review: {
        ...(stored.review ?? answersFixture()),
        ...rest,
        ...(change === undefined
          ? {}
          : { change: change && { title: null, plan_item_id: null, ...change } }),
        ...(reason === undefined
          ? {}
          : { reason: reason && { plan_item_id: null, code: null, text: null, ...reason } }),
        ...(reviewed === undefined
          ? {}
          : { reviewed_at: reviewed ? '2027-01-25T01:00:00Z' : null }),
      } as ReviewWeek['review'],
    };
    return stored;
  });
  spies.changeDay.mockImplementation(async (_token, day, _zone, changes) => {
    stored = {
      ...stored,
      days: [{ local_date: day, good_title: null, note: null, ...changes }],
    };
    return stored;
  });
  spies.leaveOut.mockImplementation(async (_token, code, out) => {
    stored = { ...stored, left_out: out ? [code] : [] };
    return stored;
  });
  spies.water.mockResolvedValue(waterFixture());
  const change = async (_token: string, id: string, body: Partial<PlanItem>) => ({
    ...stored.tasks.find((one) => one.item.id === id)!.item,
    ...body,
    version: 2,
  });
  plans.update.mockImplementation(change);
  plans.create.mockImplementation(async (_token: string, body: Partial<PlanItem>) => ({
    ...task('new', '2027-01-25').item,
    ...body,
  }));
  plans.remove.mockResolvedValue(undefined);
  plans.complete.mockImplementation(async (token: string, id: string) => change(token, id, {}));
});
afterEach(() => {
  for (const flag of flags) delete process.env[flag];
  jest.useRealTimers();
});

function show(what: React.ReactElement, mode: 'light' | 'dark' = 'light') {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference={mode}>
          <PlanningProvider account="account" service={plans as unknown as PlanningService}>
            {what}
          </PlanningProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.press(button(name));
    await jest.advanceTimersByTimeAsync(50);
  });
};
const settle = (ms = 700) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

describe('the board', () => {
  const open = async (mode?: 'light' | 'dark') => {
    show(<ReviewScreen />, mode);
    await waitFor(() => screen.getByText('Your week is ready'));
    await settle();
  };

  it('shows nothing new while it is switched off, here or on the server', async () => {
    delete process.env.EXPO_PUBLIC_REVIEW_ENABLED;
    const first = show(<ReviewScreen />);
    expect(screen.getByText(/Your evening review will live here/)).toBeTruthy();
    expect(spies.week).not.toHaveBeenCalled();
    first.unmount();
    process.env.EXPO_PUBLIC_REVIEW_ENABLED = 'true';
    spies.week.mockRejectedValue(
      new ApiError('http', 'off', { status: 404, code: 'review_not_enabled' }),
    );
    show(<ReviewScreen />);
    await waitFor(() => screen.getByText(/Your evening review will live here/));
  });

  it.each(['light', 'dark'] as const)('says every picture in words (%s)', async (mode) => {
    await open(mode);
    expect(button(/^My week\. 13 things finished\. Monday 3, Tuesday 2/)).toBeTruthy();
    expect(
      button('Water. 21 glasses on 3 days. Wednesday, Friday, Saturday and Sunday not logged'),
    ).toBeTruthy();
    expect(button('Focus. 2 h 10 min')).toBeTruthy();
    expect(button('Best time. morning, 9 of 13 before noon')).toBeTruthy();
    expect(button('Stuck. Call the bank, moved 3 times')).toBeTruthy();
    // Workout is off, so there is no empty card for it.
    expect(screen.queryByText('Training')).toBeNull();
  });

  it('goes from the coach to the four pictures', async () => {
    await open();
    await press('See your week in four pictures');
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/(app)/review-pictures',
      params: { week: MONDAY },
    });
  });

  it('opens a card, adds forgotten water on purpose, and goes back', async () => {
    await open();
    await press(/^Water\. /);
    await settle();
    await press('Wednesday, not logged. Correct it');
    expect(screen.getByText('Not logged. Do you remember it?')).toBeTruthy();
    for (let glass = 0; glass < 4; glass += 1) await press('More glasses');
    await press('Save');
    const [, day, glasses, , correction] = spies.water.mock.calls[0]!;
    expect([day, [...glasses], correction]).toEqual(['2027-01-20', [1, 2, 3, 4], true]);
    await waitFor(() => screen.getByText('Saved. The review follows'));
    await press('Back from Water');
    await settle();
    expect(screen.queryByTestId('review-card')).toBeNull();
  });

  it('corrects a forgotten task with about when it was done', async () => {
    await open();
    await press(/^My week\. /);
    await settle();
    await press('Open Tuesday');
    await press('I did Fix the shelf');
    // It was written down on Monday, so every part of Tuesday is possible.
    await press('Afternoon');
    await settle();
    expect(plans.complete.mock.calls[0]!.slice(2)).toEqual([1, '2027-01-19T16:00:00-05:00']);
  });

  it('keeps the evening answer, and lets it go again', async () => {
    await open();
    await act(async () => void fireEvent.press(screen.getByRole('tab', { name: 'Today' })));
    expect(screen.getByText('What was good today?')).toBeTruthy();
    await press('Morning 9');
    await waitFor(() => screen.getByText('Good today'));
    expect(spies.changeDay.mock.calls[0]!.slice(1)).toEqual([
      '2027-01-24',
      'America/New_York',
      { good_title: 'Morning 9' },
    ]);
    await press('Change what was good');
    expect(spies.changeDay.mock.calls[1]![3]).toEqual({ good_title: null });
  });

  it('leaves an observation out, and Undo brings it back', async () => {
    await open();
    await press(/^Best time\. /);
    await settle();
    await press('That’s not right');
    await waitFor(() => screen.getByText('I won’t say it again'));
    await press('Undo');
    await waitFor(() => screen.getAllByText('9 of 13 before noon'));
    expect(spies.leaveOut.mock.calls.map((call) => call.slice(1, 3))).toEqual([
      ['morning', true],
      ['morning', false],
    ]);
  });

  it('offers last week on Monday when it still waits', async () => {
    jest.setSystemTime(new Date('2027-01-25T08:00:00-05:00'));
    const last = weekFixture({ local_date: '2027-01-25' });
    spies.week.mockImplementation(async (_token, start) =>
      start === MONDAY
        ? last
        : weekFixture({
            week_start: start,
            local_date: '2027-01-25',
            tasks: [],
            before: { review: null, change_item: null },
          }),
    );
    show(<ReviewScreen />);
    await waitFor(() => screen.getByText('Last week is ready'));
    await press('See your week in four pictures');
    expect(mockNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ params: { week: MONDAY } }),
    );
  });

  it('is honest without signal and when loading fails', async () => {
    mockConnectivity = 'offline';
    const first = show(<ReviewScreen />);
    expect(screen.getByText('No signal')).toBeTruthy();
    first.unmount();
    mockConnectivity = 'online';
    spies.week.mockRejectedValueOnce(new ApiError('http', 'down', { status: 503 }));
    show(<ReviewScreen />);
    await waitFor(() => screen.getByText('Your week couldn’t load'));
    await press('Try again');
    await waitFor(() => screen.getByText('Your week is ready'));
  });
});

describe('the four pictures', () => {
  const open = async () => {
    mockParams = { week: MONDAY };
    show(<PicturesScreen />);
    await waitFor(() => screen.getByLabelText('Picture 1 of 4'));
  };
  const swipeTo = (index: number) =>
    act(async () => {
      fireEvent.scroll(screen.getByTestId('review-pictures'), {
        nativeEvent: { contentOffset: { x: index * 750, y: 0 } },
      });
      await jest.advanceTimersByTimeAsync(50);
    });

  it('refuses a week that is not one', () => {
    mockParams = { week: '2027-01-19' };
    show(<PicturesScreen />);
    expect(screen.getByText('to /(app)/(tabs)/review')).toBeTruthy();
  });

  it('follows the finger, and only the picture on screen is read aloud', async () => {
    await open();
    expect(screen.queryByRole('button', { name: 'Not right' })).toBeNull();
    await swipeTo(1);
    expect(screen.getByLabelText('Picture 2 of 4')).toBeTruthy();
    expect(button('That is not right')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /I am proud of/ })).toBeNull();
  });

  it('plans the change first and then notes it, and Undo takes both back', async () => {
    await open();
    const bank = stored.tasks.at(-1)!.item;
    await swipeTo(2);
    await press('No time');
    await swipeTo(3);
    await press('Yes, plan it');
    await waitFor(() => screen.getByText('In your plan'));
    expect(plans.update).toHaveBeenCalledWith('token', bank.id, {
      expected_version: 1,
      scheduled_for_date: '2027-01-25',
      timezone: 'America/New_York',
      scheduled_start_at: '2027-01-25T09:30:00-05:00',
      scheduled_end_at: null,
    });
    expect(spies.changeWeek.mock.calls.at(-1)![3]).toEqual({
      change: { kind: 'plan', title: 'Call the bank', plan_item_id: bank.id },
      observation: 'morning',
      is_reviewed: true,
    });
    await press('Undo');
    await waitFor(() => screen.getByText('Taken back'));
    expect(plans.update.mock.calls.at(-1)![2]).toMatchObject({
      expected_version: 2,
      scheduled_for_date: '2027-01-23',
    });
    expect(spies.changeWeek.mock.calls.at(-1)![3]).toEqual({ change: null, is_reviewed: false });
  });

  it('never says it is planned when the plan did not change', async () => {
    plans.update.mockRejectedValue(new ApiError('network', 'offline'));
    await open();
    await swipeTo(3);
    await press('Yes, plan it');
    await waitFor(() => screen.getByText(/No signal, so nothing changed/));
    expect(screen.queryByText('In your plan')).toBeNull();
    expect(spies.changeWeek).not.toHaveBeenCalled();
  });

  it('tells the truth when only the note about it failed, and tries again', async () => {
    spies.changeWeek.mockRejectedValueOnce(new ApiError('http', 'down', { status: 503 }));
    await open();
    await swipeTo(3);
    await press('Yes, plan it');
    await waitFor(() => screen.getByText(/Your plan is changed, but/));
    expect(screen.getByText('In your plan')).toBeTruthy();
    await press('Try again');
    await waitFor(() => screen.getByText('Saved now'));
    // The task itself was moved only once.
    expect(plans.update).toHaveBeenCalledTimes(1);
  });

  it('lets something go, or changes nothing', async () => {
    await open();
    await swipeTo(2);
    await press('Not important');
    await swipeTo(3);
    await press('Yes, let it go');
    expect(plans.remove).not.toHaveBeenCalled();
    await press('Delete');
    await waitFor(() => screen.getByRole('button', { name: 'Done' }));
    expect(plans.remove).toHaveBeenCalledTimes(1);
    expect(spies.changeWeek.mock.calls.at(-1)![3].change).toEqual({
      kind: 'let_go',
      title: 'Call the bank',
    });
  });

  it('takes no for an answer', async () => {
    await open();
    await swipeTo(3);
    await press('No change');
    await settle();
    expect(spies.changeWeek.mock.calls.at(-1)![3]).toMatchObject({
      change: { kind: 'none' },
      is_reviewed: true,
    });
    expect(plans.update).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalled();
  });

  it('saves the star and the own words', async () => {
    await open();
    await press(/^I am proud of: 2 h 10 min of focus/);
    expect(stored.review?.proud).toEqual({ key: 'focus', title: '2 h 10 min of focus' });
    await swipeTo(2);
    await press('Say it in my own words');
    fireEvent.changeText(screen.getByLabelText('What got in the way?'), ' The line was busy ');
    await press('Save');
    expect(stored.review?.reason).toMatchObject({ code: null, text: 'The line was busy' });
  });
});

describe('Food in Review', () => {
  const eggs = (id: number, day: string, quantity = 4) =>
    entryFixture(id, 'egg', 'lunch', { local_date: day, quantity });
  const entries = [
    eggs(1, '2027-01-18'),
    eggs(2, '2027-01-19'),
    eggs(3, '2027-01-21'),
    eggs(4, '2027-01-24', 2),
  ];
  const older = jest.spyOn(foodService, 'entries');
  const open = async (changes: Partial<FoodContext> = {}, mode?: 'light' | 'dark') => {
    show(
      <FoodState.Provider
        value={
          {
            off: false,
            offline: false,
            today: '2027-01-24',
            overview: overviewFixture(),
            entries,
            ...changes,
          } as FoodContext
        }
      >
        <ReviewScreen />
      </FoodState.Provider>,
      mode,
    );
    await waitFor(() => screen.getByText('Your week is ready'));
    await settle();
  };

  it.each(['light', 'dark'] as const)('has a card with its details, in %s', async (mode) => {
    await open({}, mode);
    await press(/^Food\. \d+ grams of protein a day, from 3 known days/);
    await settle();
    expect(screen.getByText('Most of your protein')).toBeTruthy();
    expect(screen.getByText('4 times')).toBeTruthy();
    expect(screen.getByText('? means not logged')).toBeTruthy();
    expect(older).not.toHaveBeenCalled();
    await press('Open Food');
    expect(mockNavigate).toHaveBeenCalledWith('/(app)/food');
  });
  it('shows today on its plate', async () => {
    await open();
    fireEvent.press(screen.getByRole('tab', { name: 'Today' }));
    await settle();
    expect(button(/^Food\. \d+ grams of protein, your goal is 110/)).toBeTruthy();
  });
  it('is not there when it is off or was never used', async () => {
    await open({ entries: [] });
    expect(screen.queryByText('Food')).toBeNull();
    screen.unmount();
    await open({ off: true, overview: undefined });
    expect(screen.queryByText('Food')).toBeNull();
  });
  it('reads a week the phone does not have', async () => {
    older.mockResolvedValue([eggs(9, '2027-01-05')]);
    await open();
    await press('Week before');
    await settle();
    expect(older).not.toHaveBeenCalled();
    await press('Week before');
    await settle();
    expect(older.mock.calls[0]!.slice(0, 3)).toEqual(['token', '2027-01-04', '2027-01-10']);
    expect(button('Food. 1 day logged')).toBeTruthy();
  });
});
