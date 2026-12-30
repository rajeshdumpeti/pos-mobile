import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import type { SessionState } from '@/features/auth/session';
import { reminderSettings } from '@/features/reminders/settings';
import { waterPreferences } from '@/features/water/data/preferences';
import { onboardingService } from './data/useOnboarding';
import { OnboardingScreen } from './OnboardingScreen';
import { TourScreen } from './TourScreen';
import type { OnboardingResource } from './types';

const mockSession = {
  getState: (): SessionState => ({
    status: 'signedIn',
    account: { accountId: 'new', onboardingRequired: true, displayName: 'Maya Rao' },
  }),
  logout: jest.fn(async () => undefined),
  refresh: jest.fn(),
};
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({
    session: mockSession,
    getAccessCredential: () => 'token',
  }),
}));
jest.mock('@/features/auth/session', () => ({ useSession: () => mockSession.getState() }));
let mockConnectivity = 'online';
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => mockConnectivity,
}));
let mockAuthorization = 'notDetermined';
const mockRequest = jest.fn(async () => ({ authorization: 'denied', canAskAgain: false }));
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: async () => ({ authorization: mockAuthorization, canAskAgain: true }),
    request: () => mockRequest(),
  },
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ replace: jest.fn() }),
    usePathname: () => '/',
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const flags = ['VOICE', 'PROFILE', 'REMINDERS', 'WATER', 'WORKOUT', 'FOCUS', 'REVIEW'].map(
  (name) => `EXPO_PUBLIC_${name}_ENABLED`,
);
const get = jest.spyOn(onboardingService, 'get');
const patch = jest.spyOn(onboardingService, 'patch');
let saved: OnboardingResource;
let client: QueryClient;
const at = (...finished_steps: string[]) => {
  saved = {
    status: 'in_progress',
    version: 1,
    unit_preference: { value: null, confirmed: false },
    about_you: {},
    finished_steps,
  } as unknown as OnboardingResource;
};
const tree = (page: React.ReactNode, mode: 'light' | 'dark') => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, right: 0, bottom: 34, left: 0 },
    }}
  >
    <ThemeProvider preference={mode}>
      <QueryClientProvider client={client}>{page}</QueryClientProvider>
    </ThemeProvider>
  </SafeAreaProvider>
);
const wrap = (page: React.ReactNode, mode: 'light' | 'dark' = 'light') => render(tree(page, mode));
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const page = (name: string) => screen.findByRole('header', { name });
const before = ['welcome', 'use', 'today', 'plan', 'voice', 'life', 'review', 'body', 'goal'];

beforeEach(async () => {
  jest.clearAllMocks();
  mockConnectivity = 'online';
  mockAuthorization = 'notDetermined';
  for (const flag of flags) process.env[flag] = 'true';
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  get.mockImplementation(async () => saved);
  patch.mockImplementation(async (_token, change) => {
    saved = {
      ...saved,
      version: saved.version + 1,
      about_you: { ...saved.about_you, ...change.about_you } as OnboardingResource['about_you'],
      finished_steps: [...new Set([...saved.finished_steps, ...(change.finished_steps ?? [])])],
    };
    return saved;
  });
  await AsyncStorage.clear();
});
afterEach(() => {
  client.clear();
  for (const flag of flags) delete process.env[flag];
});

test.each(['light', 'dark'] as const)(
  'what somebody picks comes first in the tour, in %s',
  async (mode) => {
    at('welcome');
    wrap(<OnboardingScreen />, mode);
    await page('What do you want to use?');
    press('Continue');
    expect(screen.getByText('Pick at least one, or tap Skip.')).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox', { name: /^Water/ }));
    press('Continue');
    await page('Take care of yourself too');
    expect(screen.getByRole('tab', { name: 'Water' }).props.accessibilityState.selected).toBe(true);
    press('Glass 5');
    expect(screen.getByText('5 of 8')).toBeTruthy();
    expect(patch.mock.calls[0]![1]).toEqual({
      expected_version: 1,
      finished_steps: ['use'],
      about_you: { chosen_parts: ['water'] },
    });
  },
);

test('reminders are all off, the phone asks only after a choice, and a no is fine', async () => {
  at(...before, 'hours');
  wrap(<OnboardingScreen />);
  await page('What should POS remind you of?');
  const switches = await screen.findAllByRole('switch');
  expect(switches).toHaveLength(5);
  expect(switches.every((one) => one.props.accessibilityState.checked === false)).toBe(true);
  fireEvent.press(screen.getByRole('switch', { name: 'Water' }));
  expect(screen.getByLabelText(/Time for water/)).toBeTruthy();
  expect(mockRequest).not.toHaveBeenCalled();
  press('Continue with 1');
  expect(await screen.findByText('That’s okay. POS works without reminders.')).toBeTruthy();
  expect(mockRequest).toHaveBeenCalledTimes(1);
  expect(waterPreferences.get('new').reminders).toBe('on');
  await waitFor(() =>
    expect(reminderSettings.get('new')).toMatchObject({
      tasks: false,
      morning: false,
      focus: false,
    }),
  );
  press('Continue');
  await page('Maya, POS is ready');
  expect(screen.getByText('Your phone blocks them')).toBeTruthy();
  expect(mockRequest).toHaveBeenCalledTimes(1);
});

test('without a choice the phone is never asked', async () => {
  at(...before, 'hours');
  wrap(<OnboardingScreen />);
  await screen.findAllByRole('switch');
  press('Continue without reminders');
  await page('Maya, POS is ready');
  expect(mockRequest).not.toHaveBeenCalled();
});

test('the hours decide when Good morning comes', async () => {
  at(...before);
  wrap(<OnboardingScreen />);
  await page('When does your day start and end?');
  press('Less, I wake up');
  press('Continue');
  await page('What should POS remind you of?');
  expect(reminderSettings.get('new')).toMatchObject({
    morningTime: '06:30',
    sleep: { from: '23:00', to: '06:30' },
  });
});

test('offline at the start it says so, and goes on by itself', async () => {
  at();
  mockConnectivity = 'offline';
  get.mockRejectedValueOnce(new ApiError('network', 'Lost'));
  const { rerender } = wrap(<OnboardingScreen />);
  await page('You’re offline');
  mockConnectivity = 'online';
  rerender(tree(<OnboardingScreen />, 'light'));
  await page('Your whole day in one app');
});

test('the wrong account can leave, after one question', async () => {
  at();
  wrap(<OnboardingScreen />);
  await page('Your whole day in one app');
  press('Log out');
  expect(mockSession.logout).not.toHaveBeenCalled();
  await act(async () =>
    fireEvent.press(screen.getAllByRole('button', { name: 'Log out' }).at(-1)!),
  );
  expect(mockSession.logout).toHaveBeenCalledTimes(1);
});

test('the tour again asks nothing, sends nothing and ends where it began', async () => {
  const close = jest.fn();
  wrap(<TourScreen onClose={close} />);
  await page('Start here every morning');
  for (let pages = 0; pages < 4; pages += 1) press('Continue');
  await page('See how your week went');
  press('Done');
  expect(close).toHaveBeenCalledTimes(1);
  expect(get).not.toHaveBeenCalled();
  expect(patch).not.toHaveBeenCalled();
});
