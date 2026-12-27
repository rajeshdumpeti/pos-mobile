import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import { targetToRoute } from '@/features/reminders/tapHandling';
import { parseReminderTap } from '@/lib/reminders/tap';
import { REMINDER_DATA_VERSION, REMINDER_ID_PREFIX } from '@/lib/reminders/types';
import { WaterRuntime } from './WaterRuntime';
import { WaterCard } from './components/WaterCard';
import { WaterLogTile } from './components/WaterLogTile';
import { WaterProfileSection } from './components/WaterSwitches';
import { waterPreferences } from './data/preferences';
import { waterFixture } from './testFixtures';

const mockService = { get: jest.fn(), setDay: jest.fn() };
jest.mock('./data/service', () => ({
  get waterService() {
    return mockService;
  },
}));
let mockAccount = 'account-0';
const mockRecover = jest.fn().mockResolvedValue(undefined);
jest.mock('@/features/today/PlanningProvider', () => ({
  planningRoot: ['daily-planning'],
  usePlanning: () => ({
    account: mockAccount,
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
const mockNavigate = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ navigate: mockNavigate }),
    usePathname: () => '/',
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock('@/navigation', () => ({
  routes: { app: { index: '/', notificationPermission: '/notification-permission' } },
}));
let mockAuthorization = 'authorized';
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: async () => ({ authorization: mockAuthorization, canAskAgain: true }),
  },
}));
const mockReconcile = jest.fn().mockResolvedValue(undefined);
jest.mock('@/features/reminders/appEngine', () => ({
  getAppReminderEngine: () => ({ reconcile: mockReconcile }),
}));

function open(child: ReactElement, mode: 'light' | 'dark' = 'light') {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const wrap = (inner: ReactElement) => (
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, right: 0, bottom: 34, left: 0 },
        }}
      >
        <ThemeProvider preference={mode}>{inner}</ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
  const view = render(wrap(child));
  return { ...view, again: (next: ReactElement) => view.rerender(wrap(next)) };
}
async function openCard(mode?: 'light' | 'dark') {
  const view = open(<WaterCard />, mode);
  fireEvent(await screen.findByTestId('water-scene'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 328, height: 208 } },
  });
  return view;
}
const glass = (number: number) =>
  screen.getByRole('button', { name: new RegExp(`^Glass ${number} of 8`) });
const line = () => screen.getByTestId('water-line').props.children;
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const nothingShown = () =>
  screen.queryAllByText(/./).length === 0 && screen.queryAllByRole('button').length === 0;

let account = 0;
beforeEach(() => {
  jest.clearAllMocks();
  mockService.get.mockReset().mockResolvedValue(waterFixture());
  // The server answers with what it was sent.
  mockService.setDay
    .mockReset()
    .mockImplementation(async (_token, _date, glasses: Set<number>) =>
      waterFixture([...glasses].sort()),
    );
  jest.useFakeTimers({
    now: new Date('2027-01-18T14:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
  process.env.EXPO_PUBLIC_WATER_ENABLED = 'true';
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  mockConnectivity = 'online';
  mockAuthorization = 'authorized';
  mockAccount = `account-${(account += 1)}`;
});
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_WATER_ENABLED;
  delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
});

describe('when Water stays out of the way', () => {
  it.each([undefined, '', '1', 'TRUE', ' true'])('asks for nothing with the switch %j', (value) => {
    if (value === undefined) delete process.env.EXPO_PUBLIC_WATER_ENABLED;
    else process.env.EXPO_PUBLIC_WATER_ENABLED = value;
    open(
      <>
        <WaterCard />
        <WaterProfileSection />
      </>,
    );
    expect(nothingShown()).toBe(true);
    expect(mockService.get).not.toHaveBeenCalled();
  });

  it.each([
    [
      'the server switch is off',
      new ApiError('http', 'off', { status: 404, code: 'water_not_enabled' }),
    ],
    ['the first read fails', new ApiError('network', 'down')],
  ])('shows nothing on Today when %s', async (_name, error) => {
    mockService.get.mockRejectedValue(error);
    open(<WaterCard />);
    await waitFor(() => expect(mockRecover).toHaveBeenCalled());
    expect(nothingShown()).toBe(true);
  });

  it('can be hidden and shown again from Profile', async () => {
    open(
      <>
        <WaterCard />
        <WaterProfileSection />
      </>,
    );
    fireEvent.press(await screen.findByRole('switch', { name: 'Water on Today' }));
    expect(screen.queryByTestId('water-card')).toBeNull();
    fireEvent.press(screen.getByRole('switch', { name: 'Water on Today' }));
    expect(screen.getByTestId('water-card')).toBeTruthy();
  });
});

describe('the card', () => {
  it('saves at the tap, then pours and gives a compliment', async () => {
    await openCard();
    expect(line()).toBe('Good morning. Wake up with a glass.');
    expect(screen.getByTestId('water-drop-asleep', { includeHiddenElements: true })).toBeTruthy();
    fireEvent.press(glass(1));
    await pass(0);
    expect(mockService.setDay).toHaveBeenCalledWith(
      'token',
      '2027-01-18',
      new Set([1]),
      'America/New_York',
    );
    expect(screen.getByText('1 of 8')).toBeTruthy();
    await pass(1_000);
    expect(screen.getByTestId('water-drop-pouring', { includeHiddenElements: true })).toBeTruthy();
    await pass(1_200);
    expect(line()).toBe('Great start.');
    expect(screen.getByTestId('water-drop-happy', { includeHiddenElements: true })).toBeTruthy();
    // The compliment makes room for the quiet line again.
    await pass(5_000);
    expect(line()).toBe('Nice. You’re keeping up.');
  });

  it('joins quick taps into few saves and loses none', async () => {
    let answer!: () => void;
    mockService.setDay.mockImplementationOnce(
      () => new Promise((resolve) => (answer = () => resolve(waterFixture([1])))),
    );
    await openCard();
    for (const number of [1, 2, 7]) fireEvent.press(glass(number));
    expect(mockService.setDay).toHaveBeenCalledTimes(1);
    expect(screen.getByText('3 of 8')).toBeTruthy();
    await act(async () => answer());
    await pass(0);
    expect(mockService.setDay).toHaveBeenCalledTimes(2);
    expect(mockService.setDay.mock.calls[1]![2]).toEqual(new Set([1, 2, 7]));
    await pass(9_000);
    expect(screen.getByText('3 of 8')).toBeTruthy();
    expect(glass(7).props.accessibilityLabel).toBe('Glass 7 of 8, full');
  });

  it('empties a full glass without any fuss', async () => {
    mockService.get.mockResolvedValue(waterFixture([1, 2]));
    await openCard();
    fireEvent.press(glass(2));
    await pass(50);
    expect(line()).toBe('No problem. It’s empty again.');
    expect(mockService.setDay.mock.calls[0]![2]).toEqual(new Set([1]));
    expect(screen.getByText('1 of 8')).toBeTruthy();
  });

  it('goes back to what is saved when a save fails, and says so', async () => {
    mockService.get.mockResolvedValue(waterFixture([1]));
    mockService.setDay.mockRejectedValue(new ApiError('network', 'down'));
    await openCard();
    fireEvent.press(glass(2));
    await pass(20);
    expect(line()).toBe('That didn’t save. Tap the glass again.');
    expect(screen.getByText('1 of 8')).toBeTruthy();
    await pass(3_000);
    // The pour that was on its way never plays as if it had worked.
    expect(line()).toBe('That didn’t save. Tap the glass again.');
    expect(glass(2).props.accessibilityLabel).toBe('Glass 2 of 8, empty');
  });

  it('pours nothing while offline', async () => {
    const view = await openCard();
    mockConnectivity = 'offline';
    view.again(<WaterCard />);
    fireEvent.press(glass(1));
    await pass(10);
    expect(mockService.setDay).not.toHaveBeenCalled();
    expect(line()).toBe('You’re offline. Connect, then tap again.');
  });

  it('dances after the last glass, then becomes one small line that opens again', async () => {
    mockService.get.mockResolvedValue(waterFixture([1, 2, 3, 4, 5, 6, 7]));
    await openCard();
    fireEvent.press(glass(8));
    await pass(300);
    // Never "all 8" before the glass is full.
    expect(line()).toBe('Nice. You’re keeping up.');
    await pass(1_400);
    expect(line()).toBe('All 8. You did it.');
    expect(screen.getByTestId('water-drop-dancing', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close the glasses' })).toBeNull();
    await pass(6_000);
    expect(screen.queryByTestId('water-card')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Water, 8 glasses done' }));
    expect(screen.getByTestId('water-card')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Close the glasses' }));
    expect(screen.queryByTestId('water-card')).toBeNull();
  });

  it('starts as the small line when the day is already done, in dark too', async () => {
    mockService.get.mockResolvedValue(waterFixture([1, 2, 3, 4, 5, 6, 7, 8]));
    open(<WaterCard />, 'dark');
    expect(await screen.findByText('8 glasses done')).toBeTruthy();
  });
});

describe('history', () => {
  it('shows seven days with today as it is now', async () => {
    mockService.get.mockResolvedValue(waterFixture([1, 2]));
    await openCard();
    fireEvent.press(screen.getByRole('button', { name: 'Water history' }));
    expect(screen.getByText('Your last 7 days')).toBeTruthy();
    expect(screen.getByLabelText('44 glasses in 7 days')).toBeTruthy();
    expect(screen.getByLabelText('Tuesday, 6 of 8 glasses')).toBeTruthy();
    expect(screen.getByLabelText('Today, 2 of 8 glasses')).toBeTruthy();
    expect(screen.getByText('You drank all 8 on 3 days. That’s real care.')).toBeTruthy();
  });

  it('has no button on the very first day', async () => {
    mockService.get.mockResolvedValue(waterFixture([], { has_history: false }));
    await openCard();
    expect(screen.queryByRole('button', { name: 'Water history' })).toBeNull();
  });
});

describe('reminders', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
  });
  const question = 'Want a small reminder when you fall behind?';

  it('asks once, only after a first glass', async () => {
    await openCard();
    expect(screen.queryByText(question)).toBeNull();
    fireEvent.press(glass(1));
    await pass(4_000);
    fireEvent.press(await screen.findByRole('button', { name: 'No thanks' }));
    expect(screen.queryByText(question)).toBeNull();
    expect(waterPreferences.get(mockAccount).reminders).toBe('off');
  });

  it('opens the POS permission screen when the phone has never been asked', async () => {
    mockAuthorization = 'notDetermined';
    mockService.get.mockResolvedValue(waterFixture([1]));
    await openCard();
    fireEvent.press(await screen.findByRole('button', { name: 'Yes, remind me' }));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/notification-permission'));
  });

  it('explains when notifications are off for POS', async () => {
    mockAuthorization = 'denied';
    mockService.get.mockResolvedValue(waterFixture([1]));
    await openCard();
    fireEvent.press(await screen.findByRole('button', { name: 'Yes, remind me' }));
    expect(await screen.findByText(/Notifications are off for POS/)).toBeTruthy();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  const planned = () => mockReconcile.mock.calls.map(([, , wanted]) => wanted.length);
  it.each([
    ['not answered', {}, 0],
    ['on', { reminders: 'on' as const }, 6],
    ['on, but the card is hidden', { reminders: 'on' as const, hidden: true }, 0],
    ['off', { reminders: 'off' as const }, 0],
  ])('waiting reminders match the choice: %s', async (_name, choice, count) => {
    await waterPreferences.change(mockAccount, choice);
    open(<WaterRuntime />);
    await waitFor(() => expect(planned().at(-1)).toBe(count));
  });

  it('leaves waiting reminders alone when Water cannot be read', async () => {
    await waterPreferences.change(mockAccount, { reminders: 'on' });
    mockService.get.mockRejectedValue(new ApiError('network', 'down'));
    open(<WaterRuntime />);
    await waitFor(() => expect(mockRecover).toHaveBeenCalled());
    expect(mockReconcile).not.toHaveBeenCalled();
  });

  it('removes them once when the app switch is off', async () => {
    delete process.env.EXPO_PUBLIC_WATER_ENABLED;
    open(<WaterRuntime />);
    await waitFor(() => expect(planned()).toEqual([0]));
  });

  it('a tap opens Today, only for the signed-in account', () => {
    const tap = {
      identifier: `${REMINDER_ID_PREFIX}a:water.nudge:x`,
      data: { v: REMINDER_DATA_VERSION, target: { screen: 'today' } },
    };
    expect(parseReminderTap(tap, 'b')).toBeNull();
    expect(targetToRoute(parseReminderTap(tap, 'a')!, '2027-01-18', 'n')).toEqual({
      pathname: '/(app)/(tabs)',
    });
  });
});

describe('Quick Log', () => {
  const soon = <Text>Water, coming soon</Text>;

  it('stays coming soon while Water is off', () => {
    delete process.env.EXPO_PUBLIC_WATER_ENABLED;
    open(<WaterLogTile soon={soon} />);
    expect(screen.getByText('Water, coming soon')).toBeTruthy();
  });

  it('adds the next empty glass with one tap, and stops at eight', async () => {
    mockService.get.mockResolvedValue(waterFixture([1, 2, 4, 5, 6, 7, 8]));
    open(<WaterLogTile soon={soon} />);
    fireEvent.press(await screen.findByRole('button', { name: 'Add a glass of water, 7 of 8' }));
    await pass(0);
    expect(mockService.setDay.mock.calls[0]![2]).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8]));
    fireEvent.press(screen.getByTestId('log-tile-water'));
    expect(mockService.setDay).toHaveBeenCalledTimes(1);
    expect(screen.getByText('All 8 done')).toBeTruthy();
  });
});
