import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import type { SessionState } from '@/features/auth/session';
import { PlanningProvider } from '@/features/today/PlanningProvider';
import type { PlanningService } from '@/features/today/service';
import { todayFixture } from '@/features/today/testFixtures';
import { ZONE, boardFixture, doneAt, task } from '@/features/today/board/testFixtures';
import type { PlanItem } from '@/features/today/types';
import { FocusCard, FocusNowRow } from '../components/FocusRows';
import { minutesAt } from '../components/Dial';
import { FocusProvider } from '../FocusProvider';
import { focusFixture } from '../testFixtures';
import type { SaveRoundBody } from '../types';
import { FocusScreen } from './FocusScreen';

let mockAccount = 'focus-0';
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
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => 'online',
}));
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));
const mockRouter = {
  navigate: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: () => true,
  canDismiss: () => true,
};
let mockParams: { item?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/focus',
  useLocalSearchParams: () => mockParams,
}));
let mockPermission = 'authorized';
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: async () => ({ authorization: mockPermission, canAskAgain: true }),
  },
}));
const mockEngine = { reconcile: jest.fn(async (..._args: unknown[]) => ({ ok: true })) };
jest.mock('@/features/reminders/appEngine', () => ({ getAppReminderEngine: () => mockEngine }));
const mockFocus = {
  get: jest.fn(),
  save: jest.fn(async (_token: string, _id: string, _body: SaveRoundBody) => focusFixture()),
};
jest.mock('../data/service', () => ({
  get focusService() {
    return mockFocus;
  },
}));

// The picture has its own test. Here it would only make every step slow.
jest.mock('../components/sky/FocusSky', () => ({ FocusSky: () => null }));

const NOON = Date.parse('2026-12-22T17:00:00Z');
const MINUTE = 60_000;
function planning(items: PlanItem[]) {
  return {
    today: jest.fn().mockResolvedValue({ ...todayFixture(), timezone: ZONE }),
    board: jest.fn(async () => boardFixture(items)),
    complete: jest.fn(async (_token: string, id: string) => ({
      ...items.find((item) => item.id === id)!,
      version: 2,
      completed_at: doneAt,
    })),
    create: jest.fn(async (_token: string, body: Partial<PlanItem>) => task(body.title!, body)),
  };
}
const flush = async () => {
  for (let i = 0; i < 6; i += 1)
    await act(async () => void (await jest.advanceTimersByTimeAsync(5)));
};
const listeners = new Set<(state: string) => void>();
/** Time passes. A long time jumps, like a locked phone, and the last seconds are lived through. */
const wait = async (all: number) => {
  let ms = all;
  if (all > 10_000) {
    ms = 3_000;
    jest.setSystemTime(Date.now() + all - ms);
    await act(async () => listeners.forEach((listener) => listener('active')));
  }
  await act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  await flush();
};
async function open(items: PlanItem[] = [], child = <FocusScreen />) {
  const service = planning(items);
  const client = new QueryClient();
  const view = render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference="light">
          <PlanningProvider account={mockAccount} service={service as unknown as PlanningService}>
            <FocusProvider>{child}</FocusProvider>
          </PlanningProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await flush();
  return { ...view, service };
}
const tap = async (name: string | RegExp) => {
  fireEvent.press(screen.getByRole('button', { name }));
  await flush();
};
const sent = (call = 0) => mockFocus.save.mock.calls[call]!;

let count = 0;
beforeEach(() => {
  jest.useFakeTimers({ now: NOON });
  listeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const one = listener as (state: string) => void;
    listeners.add(one);
    return { remove: () => void listeners.delete(one) };
  });
  count += 1;
  mockAccount = `focus-${count}`;
  mockParams = {};
  mockPermission = 'authorized';
  jest.clearAllMocks();
  mockFocus.get.mockResolvedValue(focusFixture({ recent_titles: ['Practice guitar'] }));
  mockFocus.save.mockResolvedValue(focusFixture());
  process.env.EXPO_PUBLIC_FOCUS_ENABLED = 'true';
  process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_FOCUS_ENABLED;
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
});

test('a whole round for a to-do: work, break, another round, done', async () => {
  const report = task('Send the report');
  const { service } = await open([report, task('Call mom')]);
  await tap('Send the report');
  expect(screen.getByLabelText(/^What gets your focus/).props.value).toBe('Send the report');
  await tap('Start');
  expect(screen.getByRole('header', { name: 'Send the report' })).toBeTruthy();
  await wait(10 * MINUTE);
  expect(screen.getByLabelText('15 minutes left')).toBeTruthy();
  expect(screen.getByLabelText('10 minutes of focus')).toBeTruthy();
  expect(mockFocus.save).not.toHaveBeenCalled();

  await wait(15 * MINUTE);
  expect(screen.getByText('Well done')).toBeTruthy();
  const [, id, body] = sent();
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(body).toEqual({
    timezone: ZONE,
    title: 'Send the report',
    plan_item_id: report.id,
    local_date: '2026-12-22',
    started_at: expect.stringMatching(/^2026-12-22T17:00/),
    ended_at: expect.stringMatching(/^2026-12-22T17:25/),
    focused_seconds: 1500,
    planned_minutes: 25,
  });
  await wait(5_000);
  expect(screen.getByText('Take 5 minutes')).toBeTruthy();
  await wait(5 * MINUTE);
  expect(screen.getByText('Ready for another round?')).toBeTruthy();
  // After a long round a shorter one is offered, and it never starts by itself.
  expect(screen.getByRole('button', { name: '15 minutes' }).props.accessibilityState).toMatchObject(
    { selected: true },
  );
  await wait(10 * MINUTE);
  expect(mockFocus.save).toHaveBeenCalledTimes(1);
  await tap('Start');
  expect(screen.getByText('round 2')).toBeTruthy();
  await wait(15 * MINUTE + 3_000);
  await wait(3_000);
  await tap('Skip break');
  await tap('I’m finished');
  expect(screen.getByText('Is “Send the report” done?')).toBeTruthy();
  await tap('Yes, it is done');
  expect(service.complete).toHaveBeenCalledWith('token', report.id, 1);
  expect(screen.getByText('Send the report is done')).toBeTruthy();
  expect(screen.getByText('40 minutes of focus are saved for Send the report.')).toBeTruthy();
  await tap('Back to Today');
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(app)/(tabs)');
});

test('own words need no to-do, and can be added to the day afterwards', async () => {
  const { service } = await open([]);
  fireEvent.changeText(screen.getByLabelText(/^What gets your focus/), '  Read   the contract ');
  await tap('10 minutes');
  await tap('Start');
  await wait(4 * MINUTE + 2_000);
  await tap('Done');
  await tap('Stop and keep 4 minutes');
  expect(sent()[2]).toMatchObject({
    title: 'Read the contract',
    plan_item_id: null,
    planned_minutes: 10,
  });
  await tap('Add to My day');
  expect(service.create.mock.calls[0]![1]).toMatchObject({
    title: 'Read the contract',
    scheduled_for_date: '2026-12-22',
    scheduled_start_at: null,
  });
  expect(screen.getByText('Read the contract is in your day')).toBeTruthy();
});

test('nothing has to be written; it can be said at the end', async () => {
  await open();
  await tap('Start');
  expect(screen.getByText('Your time')).toBeTruthy();
  await wait(2 * MINUTE);
  await tap('Done');
  await tap('Stop and keep 2 minutes');
  expect(sent()[2].title).toBeNull();
  fireEvent.changeText(screen.getByLabelText(/^What was it/), 'Thinking');
  await tap('Close');
  // The same round, corrected. Never a second one.
  expect(sent(1)[1]).toBe(sent()[1]);
  expect(sent(1)[2].title).toBe('Thinking');
  expect(screen.getByText('2 minutes of focus are saved for Thinking.')).toBeTruthy();
});

test('pause, go on, five minutes more, and a stop that keeps nothing', async () => {
  await open();
  await tap('Start');
  await wait(3 * MINUTE);
  await tap('Pause');
  await wait(30 * MINUTE);
  expect(screen.getByText('Paused')).toBeTruthy();
  expect(screen.getByLabelText('22 minutes left')).toBeTruthy();
  await tap('Go on');
  await tap('5 minutes more');
  expect(screen.getByLabelText('27 minutes left')).toBeTruthy();
  // The time stands still while POS asks.
  await tap('Done');
  await wait(5 * MINUTE);
  await tap('Go on');
  expect(screen.getByLabelText('27 minutes left')).toBeTruthy();
  await tap('Done');
  await tap('Stop and don’t keep it');
  expect(screen.getByLabelText(/^What gets your focus/)).toBeTruthy();
  expect(mockFocus.save).not.toHaveBeenCalled();
});

test('without a signal the minutes are never called saved, and one tap sends them', async () => {
  mockFocus.save.mockRejectedValue(new ApiError('network', 'x'));
  await open();
  fireEvent.changeText(screen.getByLabelText(/^What gets your focus/), 'Guitar');
  await tap('10 minutes');
  await tap('Start');
  await wait(10 * MINUTE + 5_000);
  expect(
    screen.getByRole('button', {
      name: 'No signal, so your minutes are not saved yet. Try again',
    }),
  ).toBeTruthy();
  // Nothing is sent again without a tap.
  await wait(MINUTE);
  expect(mockFocus.save).toHaveBeenCalledTimes(1);
  await tap('Skip break');
  await tap('I’m finished');
  await tap('Close');
  expect(screen.getByText('Not saved yet')).toBeTruthy();
  expect(screen.queryByText(/are saved/)).toBeNull();
  mockFocus.save.mockResolvedValue(focusFixture());
  await tap('Try again');
  expect(screen.getByText('10 minutes of focus are saved for Guitar.')).toBeTruthy();
});

test('closing POS in the middle does not stop the timer', async () => {
  const first = await open();
  await tap('Start');
  await wait(5 * MINUTE);
  first.unmount();
  await act(async () => jest.setSystemTime(NOON + 26 * MINUTE));
  await open();
  await wait(1_000);
  expect(screen.getByText('Take 5 minutes')).toBeTruthy();
  expect(sent()[2]).toMatchObject({ focused_seconds: 1500 });
  expect(JSON.stringify(await AsyncStorage.getAllKeys())).toContain(mockAccount);
});

test('coming back from the background shows the real time at once', async () => {
  await open();
  await tap('Start');
  jest.setSystemTime(NOON + 40 * MINUTE);
  await act(async () => listeners.forEach((listener) => listener('active')));
  await flush();
  expect(screen.getByText('Ready for another round?')).toBeTruthy();
  expect(mockFocus.save).toHaveBeenCalledTimes(1);
});

test('the phone is told when to ring, and told to forget it', async () => {
  mockPermission = 'notDetermined';
  await open();
  const waiting = () =>
    (mockEngine.reconcile.mock.calls.at(-1)![2] as { entityId: string }[]).map((r) => r.entityId);
  await tap('Start');
  expect(waiting()).toEqual(['round', 'break']);
  await tap('Pause');
  expect(waiting()).toEqual([]);
  // POS offers it once in the place where it helps, and never asks by itself.
  expect(mockRouter.navigate).not.toHaveBeenCalled();
  await tap('Ring when it ends');
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/notification-permission');
});

test('opened from a task, the task is already chosen', async () => {
  const report = task('Send the report');
  mockParams = { item: report.id };
  await open([report]);
  expect(screen.getByLabelText(/^What gets your focus/).props.value).toBe('Send the report');
});

test('leaving the screen keeps the timer on, and the row outside shows it', async () => {
  await open(
    [],
    <>
      <FocusScreen />
      <FocusNowRow />
      <FocusCard />
    </>,
  );
  expect(screen.queryByRole('button', { name: 'Open Focus' })).toBeNull();
  await tap('Start');
  await tap('Back from Focus');
  expect(mockRouter.back).toHaveBeenCalled();
  await wait(5 * MINUTE + 1_000);
  await tap('Open Focus');
  expect(screen.getAllByRole('button', { name: 'Focus, 20 min left' })).toHaveLength(2);
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/focus');
});

test('the server switch hides Focus, and the build switch asks the server nothing', async () => {
  mockFocus.get.mockRejectedValue(new ApiError('http', 'x', { code: 'focus_not_enabled' }));
  const view = await open([], <FocusCard />);
  expect(screen.queryByText('Focus')).toBeNull();
  view.unmount();
  mockFocus.get.mockClear();
  delete process.env.EXPO_PUBLIC_FOCUS_ENABLED;
  await open([], <FocusCard />);
  expect(screen.queryByText('Focus')).toBeNull();
  expect(mockFocus.get).not.toHaveBeenCalled();
  // What an earlier build left waiting is taken back.
  expect(mockEngine.reconcile.mock.calls.at(-1)![2]).toEqual([]);
});

test('turning the sun', async () => {
  // Top, right, bottom, left.
  expect(minutesAt(100, 0, 100, 60)).toBe(60);
  expect(minutesAt(200, 100, 100, 25)).toBe(15);
  expect(minutesAt(100, 200, 100, 25)).toBe(30);
  expect(minutesAt(0, 100, 100, 30)).toBe(45);
  // Past the top it stays at the end where it was.
  expect(minutesAt(110, 0, 100, 55)).toBe(60);
  expect(minutesAt(90, 0, 100, 5)).toBe(5);
  await open();
  const dial = screen.getByRole('adjustable');
  expect(dial.props.accessibilityValue).toMatchObject({ now: 25, text: '25 minutes' });
  fireEvent(dial, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(screen.getByRole('adjustable').props.accessibilityValue.now).toBe(30);
});
