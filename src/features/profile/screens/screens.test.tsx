import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api';
import { ThemeProvider } from '@/design-system/theme';
import type { SessionState } from '@/features/auth/session';
import { foodReminderChoice } from '@/features/food/data/reminderChoice';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { reminderSettings } from '@/features/reminders/settings';
import { PlanningProvider } from '@/features/today/PlanningProvider';
import { AccountDeletedOverlay } from '../components/AccountDeletedOverlay';
import { farewell } from '../data/farewell';
import { profileService } from '../data/service';
import { onboardingService } from '@/features/onboarding/data/useOnboarding';
import type { OnboardingResource } from '@/features/onboarding/types';
import { AboutYouScreen } from './AboutYouScreen';
import { AppSettingsScreen } from './AppSettingsScreen';
import { DeleteConfirmScreen } from './DeleteConfirmScreen';
import { DeleteScreen } from './DeleteScreen';
import { HelpScreen } from './HelpScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { PasswordScreen } from './PasswordScreen';
import { PrivacyScreen } from './PrivacyScreen';
import { ProfileHomeScreen } from './ProfileHomeScreen';
import { YouScreen } from './YouScreen';

const mockSession = {
  getState: (): SessionState => ({
    status: 'signedIn',
    account: { accountId: 'account', onboardingRequired: false, displayName: 'Sam Taylor' },
  }),
  clear: jest.fn(async () => undefined),
  refresh: jest.fn(),
  rename: jest.fn(),
  logout: jest.fn(async () => undefined),
  logoutAll: jest.fn(async () => true),
};
const mockGoogle = {
  choose: jest.fn(),
  forget: jest.fn(async () => undefined),
  disconnect: jest.fn(async () => undefined),
};
jest.mock('@/features/auth/integration/google/googleAccount', () => ({
  ...jest.requireActual('@/features/auth/integration/google/googleAccount'),
  googleAccount: {
    choose: () => mockGoogle.choose(),
    forget: () => mockGoogle.forget(),
    disconnect: () => mockGoogle.disconnect(),
  },
}));
const mockReset = jest.fn(async (_email: string) => undefined);
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({
    session: mockSession,
    passwordRecovery: { request: mockReset },
    getAccessCredential: () => 'token',
  }),
}));
jest.mock('@/features/auth/session', () => ({ useSession: () => mockSession.getState() }));
let mockConnectivity = 'online';
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => mockConnectivity,
}));
jest.mock('@/features/auth/integration/useRegistration', () => ({
  useRegistrationPolicy: () => ({ data: undefined }),
}));
let mockAuthorization = 'authorized';
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: async () => ({ authorization: mockAuthorization, canAskAgain: false }),
  },
}));
const mockRouter = {
  navigate: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  setParams: jest.fn(),
  canGoBack: () => true,
};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => mockRouter,
    usePathname: () => '/settings',
    useLocalSearchParams: () => ({}),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const profile = {
  display_name: 'Sam Taylor',
  email: 'sam@example.com',
  weight_unit: 'kg',
} as const;
const spies = {
  profile: jest.spyOn(profileService, 'profile'),
  change: jest.spyOn(profileService, 'change'),
  summary: jest.spyOn(profileService, 'deletionSummary'),
  password: jest.spyOn(profileService, 'changePassword'),
  remove: jest.spyOn(profileService, 'deleteAccount'),
};
const flags = ['PROFILE', 'REMINDERS', 'WATER', 'WORKOUT', 'FOCUS'].map(
  (name) => `EXPO_PUBLIC_${name}_ENABLED`,
);
let client: QueryClient;
const show = (page: React.ReactNode, mode: 'light' | 'dark' = 'light') =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference={mode}>
        <QueryClientProvider client={client}>
          <PlanningProvider account="account">{page}</PlanningProvider>
          <AccountDeletedOverlay />
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(async () => {
  jest.clearAllMocks();
  mockConnectivity = 'online';
  mockAuthorization = 'authorized';
  for (const flag of flags) process.env[flag] = 'true';
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL = 'help@example.com';
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  spies.profile.mockResolvedValue(profile);
  spies.change.mockImplementation(async (_token, changes) => ({ ...profile, ...changes }));
  spies.summary.mockResolvedValue({
    tasks: 214,
    workouts: 38,
    water_days: 61,
    focus_minutes: 570,
    reviews: 12,
    programs: 0,
  });
  spies.password.mockResolvedValue(undefined);
  spies.remove.mockResolvedValue(undefined);
  await AsyncStorage.clear();
  await reminderSettings.change('account', {
    on: true,
    hideNames: false,
    tasks: true,
    morning: true,
    focus: true,
  });
});
afterEach(() => {
  act(() => farewell.end());
  client.clear();
  for (const flag of [...flags, 'EXPO_PUBLIC_SUPPORT_EMAIL']) delete process.env[flag];
});

test.each(['light', 'dark'] as const)('the first page leads everywhere, in %s', async (mode) => {
  show(<ProfileHomeScreen />, mode);
  await screen.findByRole('button', { name: 'You, Sam Taylor, sam@example.com' });
  await screen.findByRole('button', { name: /^Notifications, 3 of 5/ });
  press('Privacy and data');
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/settings/privacy');
  expect(screen.queryByText(/Currency/)).toBeNull();
});

test('logging out waits for the sheet, and every phone needs a connection', async () => {
  jest.useFakeTimers();
  try {
    mockConnectivity = 'offline';
    show(<ProfileHomeScreen />);
    press('Log out');
    expect(
      screen.getByRole('button', { name: 'Log out on every phone' }).props.accessibilityState
        .disabled,
    ).toBe(true);
    press('Log out on this phone');
    expect(mockSession.logout).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(500));
    expect(mockSession.logout).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

test('a new name is cleaned, saved, and the greeting follows', async () => {
  show(<YouScreen />);
  await screen.findByText('sam@example.com');
  press('Name, Sam Taylor');
  type('Your name', '   ');
  press('Save');
  await screen.findByText('Please type a name.');
  expect(spies.change).not.toHaveBeenCalled();
  type('Your name', ' Maya   Lee ');
  press('Save');
  await waitFor(() => expect(mockSession.rename).toHaveBeenCalledWith('Maya Lee'));
  expect(spies.change).toHaveBeenCalledWith('token', { display_name: 'Maya Lee' });
  await screen.findByRole('button', { name: 'Name, Maya Lee' });
});

test('without a connection name and password rest', async () => {
  mockConnectivity = 'offline';
  show(<YouScreen />);
  expect(
    screen.getByRole('button', { name: 'Name, Sam Taylor' }).props.accessibilityState.disabled,
  ).toBe(true);
  expect(spies.profile).not.toHaveBeenCalled();
});

test('a wrong password keeps you signed in and says how many tries are left', async () => {
  spies.password.mockRejectedValueOnce(
    new ApiError('http', 'x', { status: 403, code: 'password_incorrect', triesLeft: 4 }),
  );
  show(<PasswordScreen />);
  type('Password now', 'the old long password');
  type('New password', 'short');
  press('Save password');
  await screen.findByText(/Please use at least 15 letters/);
  expect(spies.password).not.toHaveBeenCalled();
  type('New password', 'a brand new long password');
  press('Save password');
  await screen.findByText(/4 tries left/);
  expect(mockSession.clear).not.toHaveBeenCalled();
  expect(mockRouter.back).not.toHaveBeenCalled();
  press('Save password');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  // Nothing typed is kept anywhere.
  expect(
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map((q) => q.state),
    ),
  ).not.toContain('brand new');
  expect(client.getMutationCache().getAll()).toHaveLength(0);
});

test('a forgotten password asks before a mail is sent', async () => {
  show(<PasswordScreen />);
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'I forgot my password' }).props.accessibilityState
        .disabled,
    ).toBe(false),
  );
  press('I forgot my password');
  expect(mockReset).not.toHaveBeenCalled();
  press('Send the link');
  await screen.findByText('Check your email');
  expect(mockReset).toHaveBeenCalledWith('sam@example.com');
});

test('notifications: the picture follows the switches', async () => {
  const cancelAll = jest
    .spyOn(getAppReminderEngine(), 'cancelAll')
    .mockResolvedValue({ ok: true, status: 'cancelled' });
  show(<NotificationsScreen />);
  await screen.findByLabelText(/Your lock screen. Example: Starting soon. "Call the bank"/);
  const flip = (name: string) => fireEvent.press(screen.getByRole('switch', { name }));
  await act(async () => flip('Hide names'));
  await screen.findByLabelText(/Example: POS. An item in your plan starts/);
  await act(async () => flip('Tasks'));
  await screen.findByLabelText('Your lock screen. Tasks: no message will come');
  expect(reminderSettings.get('account')).toMatchObject({ hideNames: true, tasks: false });
  await act(async () => flip('Notifications'));
  await screen.findByLabelText('Your lock screen. POS stays quiet');
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('switch', { name: 'Tasks' })).toBeNull();
});

test('notifications: Food is off at first, and its moment can be changed', async () => {
  process.env.EXPO_PUBLIC_FOOD_ENABLED = 'true';
  try {
    show(<NotificationsScreen />);
    const food = await screen.findByRole('switch', { name: 'Food' });
    expect(food.props.accessibilityState.checked).toBe(false);
    expect(screen.queryByText('Before dinner')).toBeNull();
    await act(async () => fireEvent.press(food));
    await screen.findByLabelText(/Example: Dinner is coming up/);
    await act(async () =>
      fireEvent.press(screen.getByRole('button', { name: 'Food moment, Before dinner' })),
    );
    await screen.findByLabelText(/Example: What did you have for lunch/);
    expect(screen.getByRole('button', { name: 'Food moment, After lunch' })).toBeTruthy();
    expect(foodReminderChoice.get('account')).toMatchObject({ on: true, time: 'lunch' });
  } finally {
    delete process.env.EXPO_PUBLIC_FOOD_ENABLED;
  }
});

test('never asked: turning it on opens the page that asks', async () => {
  mockAuthorization = 'notDetermined';
  show(<NotificationsScreen />);
  const main = await screen.findByRole('switch', { name: 'Notifications' });
  expect(main.props.accessibilityState.checked).toBe(false);
  await act(async () => fireEvent.press(main));
  await waitFor(() =>
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/notification-permission'),
  );
});

test('blocked on the phone: only its settings can help', async () => {
  mockAuthorization = 'denied';
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  show(<NotificationsScreen />);
  const main = await screen.findByRole('switch', { name: 'Notifications' });
  expect(main.props.accessibilityState).toMatchObject({ checked: false, disabled: true });
  press('Settings');
  expect(open).toHaveBeenCalled();
});

test('pounds are only another way to show it, and a failure puts kilograms back', async () => {
  show(<AppSettingsScreen />);
  await waitFor(() => expect(spies.profile).toHaveBeenCalled());
  await screen.findByText('Example: Bench press, 40 kg');
  spies.change.mockRejectedValueOnce(new ApiError('network', 'x'));
  await act(async () => fireEvent.press(screen.getByText('Pounds')));
  await screen.findByText('No internet. Nothing was changed.');
  expect(screen.getByText('Example: Bench press, 40 kg')).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText('Pounds')));
  await screen.findByText('Example: Bench press, 95 lb');
  expect(spies.change).toHaveBeenLastCalledWith('token', { weight_unit: 'lb' });
});

test('writing to us is hidden without an address, and says when mail does not open', async () => {
  delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
  const hidden = show(<HelpScreen />);
  expect(screen.queryByText('I have a question')).toBeNull();
  hidden.unmount();
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL = 'help@example.com';
  jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no mail app'));
  show(<HelpScreen />);
  press('Something is broken');
  await screen.findByText('We couldn’t open your mail app.');
});

test('missing documents hide only their rows', () => {
  show(<PrivacyScreen />);
  expect(screen.queryByText('Privacy Policy')).toBeNull();
  press('Delete my account');
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/settings/delete');
});

test('deleting: first the numbers, and nothing happens yet', async () => {
  show(<DeleteScreen />);
  await screen.findByLabelText('214 tasks');
  expect(screen.getByLabelText('9 h of focus')).toBeTruthy();
  press('Continue');
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/settings/delete-confirm');
  expect(spies.remove).not.toHaveBeenCalled();
});

test('deleting: a wrong password deletes nothing, five make a pause', async () => {
  spies.remove.mockRejectedValueOnce(
    new ApiError('http', 'x', {
      status: 429,
      code: 'password_tries_exceeded',
      retryAfterSeconds: 900,
    }),
  );
  show(<DeleteConfirmScreen />);
  await waitFor(() => expect(spies.summary).toHaveBeenCalled());
  press('Delete forever');
  await screen.findByText(/Please type your password/);
  expect(spies.remove).not.toHaveBeenCalled();
  type('Password', 'wrong');
  press('Delete forever');
  await screen.findByText(/Please wait 15 minutes/);
  expect(
    screen.getByRole('button', { name: 'Delete forever' }).props.accessibilityState.disabled,
  ).toBe(true);
  expect(mockSession.clear).not.toHaveBeenCalled();
  press('Keep my account');
  expect(mockRouter.dismissTo).toHaveBeenCalledWith({
    pathname: '/(app)/settings',
    params: { kept: '1' },
  });
});

test('deleting: the server first, then the phone, then goodbye', async () => {
  await AsyncStorage.multiSet([
    ['@pos/workout/v1/account', '{}'],
    ['@pos/workout/v1/other', '{}'],
  ]);
  show(<DeleteConfirmScreen />);
  await waitFor(() => expect(spies.summary).toHaveBeenCalled());
  type('Password', 'the old long password');
  press('Delete forever');
  await screen.findByText('Deleting your data');
  expect(spies.remove).toHaveBeenCalledWith('token', { password: 'the old long password' });
  await waitFor(() => expect(mockSession.clear).toHaveBeenCalledTimes(1));
  await waitFor(async () =>
    expect(await AsyncStorage.getAllKeys()).toEqual(['@pos/workout/v1/other']),
  );
  await screen.findByText('Your account is deleted', {}, { timeout: 5_000 });
  press('Done');
  expect(screen.queryByTestId('account-deleted')).toBeNull();
}, 12_000);

test('somebody who joined with Google has no password row, and Google confirms the deletion', async () => {
  spies.profile.mockResolvedValue({ ...profile, has_password: false, google_connected: true });
  const you = show(<YouScreen />);
  await screen.findByText('Connected. You can sign in with it.');
  expect(screen.queryByText('Password')).toBeNull();
  you.unmount();

  mockGoogle.choose.mockResolvedValueOnce({ kind: 'closed' });
  show(<DeleteConfirmScreen />);
  await screen.findByRole('button', { name: 'Continue with Google and delete' });
  expect(screen.queryByLabelText('Password')).toBeNull();
  press('Continue with Google and delete');
  await screen.findByText('Google was closed. Nothing was changed.');
  expect(spies.remove).not.toHaveBeenCalled();

  mockGoogle.choose.mockResolvedValue({ kind: 'chosen', idToken: 'proof', person: {} });
  spies.remove.mockRejectedValueOnce(
    new ApiError('http', 'x', { status: 403, code: 'google_account_mismatch' }),
  );
  press('Continue with Google and delete');
  await screen.findByText(/This is another Google account/);
  expect(mockGoogle.forget).toHaveBeenCalledTimes(1);
  expect(mockSession.clear).not.toHaveBeenCalled();

  press('Continue with Google and delete');
  await waitFor(() => expect(mockGoogle.disconnect).toHaveBeenCalledTimes(1));
  expect(spies.remove).toHaveBeenLastCalledWith('token', { google_id_token: 'proof' });
  expect(mockSession.clear).toHaveBeenCalledTimes(1);
}, 12_000);

describe('about you', () => {
  const saved = {
    version: 3,
    unit_preference: { value: 'metric', confirmed: true },
    about_you: { height_mm: 1800, wake_minute: 420, sleep_minute: 1380 },
    finished_steps: [],
  } as unknown as OnboardingResource;
  const get = jest.spyOn(onboardingService, 'get');
  const patch = jest.spyOn(onboardingService, 'patch');
  beforeEach(() => {
    get.mockResolvedValue(saved);
    patch.mockImplementation(async (_token, { about_you }) => ({
      ...saved,
      version: 4,
      about_you: { ...saved.about_you, ...about_you } as OnboardingResource['about_you'],
    }));
  });

  test('only what was changed is sent, and cancel keeps nothing', async () => {
    show(<AboutYouScreen />);
    fireEvent.press(await screen.findByRole('button', { name: /180 cm/ }));
    press('More, Height');
    press('Cancel');
    expect(patch).not.toHaveBeenCalled();
    press(/^Height, weight and age/);
    press('More, Weight');
    press('Save');
    await screen.findByRole('button', { name: /180 cm, 71 kg/ });
    expect(patch).toHaveBeenCalledWith('token', {
      about_you: { weight_grams: 71_000 },
      expected_version: 3,
    });
  });

  test('a new wake-up time moves Good morning, but never a time somebody chose', async () => {
    await reminderSettings.change('account', { morningTime: '07:00' });
    show(<AboutYouScreen />);
    await screen.findByRole('button', { name: /180 cm/ });
    press(/^Your day/);
    press('More, I wake up');
    press('Save');
    await waitFor(() =>
      expect(reminderSettings.get('account')).toMatchObject({
        morningTime: '07:30',
        sleep: { from: '23:00', to: '07:30' },
      }),
    );
    await reminderSettings.change('account', { morningTime: '09:15' });
    press(/^Your day/);
    press('More, I wake up');
    press('Save');
    await waitFor(() => expect(reminderSettings.get('account')?.sleep?.to).toBe('08:00'));
    expect(reminderSettings.get('account')?.morningTime).toBe('09:15');
  });

  test('deleting asks first and takes everything away', async () => {
    show(<AboutYouScreen />);
    await screen.findByRole('button', { name: /180 cm/ });
    press('Delete these answers');
    expect(patch).not.toHaveBeenCalled();
    press('Delete');
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    const sent = patch.mock.calls[0]![1].about_you!;
    expect(Object.values(sent).every((value) => value === null)).toBe(true);
    expect(sent).not.toHaveProperty('chosen_parts');
    expect(reminderSettings.get('account')?.sleep).toBeUndefined();
  });
});

test('Help opens the tour and answers one question at a time, only about what exists', () => {
  delete process.env.EXPO_PUBLIC_WORKOUT_ENABLED;
  show(<HelpScreen />);
  press(/^Show me the tour again/);
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(app)/settings/tour');
  expect(screen.queryByText('Can I bring my own workout plan?')).toBeNull();
  press('Who can see my data?, closed');
  expect(screen.getByText(/never sold/)).toBeTruthy();
  press('How do I delete my account?, closed');
  expect(screen.queryByText(/never sold/)).toBeNull();
});
