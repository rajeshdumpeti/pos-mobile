import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Dimensions, Linking, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, createTheme } from '@/design-system/theme';
import { SessionProvider } from '@/features/auth/session';
import { ShellHeader, displayInitials, greeting } from './ShellHeader';
import {
  ComingSoonScreen,
  PrivacyDataScreen,
  ProfileScreen,
  SecondaryScreen,
} from './ShellScreens';
import { ShellTabBar } from './ShellTabBar';
import { routes } from '@/navigation';
const mockNavigate = jest.fn(),
  mockBack = jest.fn(),
  mockDismiss = jest.fn(),
  mockLogout = jest.fn();
let mockHoldAnimation = false;
let mockFinishAnimation: ((finished: boolean) => void) | undefined;
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  withTiming: (value: number, _config: object, completion?: (finished: boolean) => void) => {
    if (completion) {
      if (mockHoldAnimation) mockFinishAnimation = completion;
      else completion(true);
    }
    return value;
  },
}));
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({ session: { logout: mockLogout } }),
}));
let mockPolicy: unknown;
jest.mock('@/features/auth/integration/useRegistration', () => ({
  useRegistrationPolicy: () => ({ data: mockPolicy }),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  useRouter: () => ({
    navigate: mockNavigate,
    back: mockBack,
    dismiss: mockDismiss,
    replace: jest.fn(),
    canGoBack: () => true,
    canDismiss: () => true,
  }),
}));
const wrap = (children: React.ReactNode, mode: 'light' | 'dark' = 'light') => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, right: 0, bottom: 34, left: 0 },
    }}
  >
    <ThemeProvider preference={mode}>
      <SessionProvider
        state={{
          status: 'signedIn',
          account: { accountId: 'fixture', displayName: 'Alex Taylor', onboardingRequired: false },
        }}
      >
        {children}
      </SessionProvider>
    </ThemeProvider>
  </SafeAreaProvider>
);
beforeEach(() => {
  jest.clearAllMocks();
  mockHoldAnimation = false;
  mockFinishAnimation = undefined;
});
test('initials handle missing, blank, single, and multiple names', () => {
  expect(displayInitials()).toBe('POS');
  expect(displayInitials('  ')).toBe('POS');
  expect(displayInitials('Alex')).toBe('A');
  expect(displayInitials('Alex Morgan Taylor')).toBe('AT');
});
test('greeting follows local morning, afternoon and evening', () => {
  expect(greeting(new Date(2026, 9, 1, 8))).toBe('Good morning');
  expect(greeting(new Date(2026, 9, 1, 14))).toBe('Good afternoon');
  expect(greeting(new Date(2026, 9, 1, 20))).toBe('Good evening');
});
test.each(['light', 'dark'] as const)(
  'header uses authoritative name and accessible actions in %s',
  (mode) => {
    const view = render(wrap(<ShellHeader title="Today" />, mode));
    expect(view.getByTestId('shell-header')).toBeTruthy();
    expect(view.getByRole('header').props.children).toContain('Alex Taylor');
    fireEvent.press(view.getByLabelText('Open Notifications'));
    fireEvent.press(view.getByLabelText('Open Notifications'));
    expect(mockNavigate).toHaveBeenCalledWith(routes.app.notifications);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    view.unmount();
    const returned = render(wrap(<ShellHeader title="Plan" />, mode));
    fireEvent.press(returned.getByLabelText('Open Profile'));
    expect(mockNavigate).toHaveBeenCalledWith(routes.app.profile);
  },
);
test.each([
  ['Life', 'grid', 'Your life areas will live here: nutrition, workout, money, health and focus.'],
  ['Review', 'moon', 'Your evening review will live here. Today already shows what you finished.'],
] as const)('%s is a short "coming soon" screen with the usual header', (title, icon, body) => {
  const view = render(
    wrap(
      <QueryClientProvider client={new QueryClient()}>
        <ComingSoonScreen title={title} icon={icon} body={body} />
      </QueryClientProvider>,
    ),
  );
  expect(view.getByText('Coming soon')).toBeTruthy();
  expect(view.getByText(body)).toBeTruthy();
  expect(view.getByRole('header', { name: title })).toBeTruthy();
  expect(view.getByLabelText('Open Notifications')).toBeTruthy();
  expect(view.getByLabelText('Open Profile')).toBeTruthy();
});
test('Quick Log uses regular screen history; Profile modal dismisses with aligned Back and title', () => {
  const secondary = render(
    wrap(<SecondaryScreen title="Quick Log" body="Your quick logging actions go here." />),
  );
  fireEvent.press(secondary.getByLabelText('Back from Quick Log'));
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockDismiss).not.toHaveBeenCalled();
  secondary.unmount();
  const modal = render(wrap(<SecondaryScreen title="Profile" modal />));
  expect(StyleSheet.flatten(modal.getByTestId('secondary-header').props.style).flexDirection).toBe(
    'row',
  );
  fireEvent.press(modal.getByLabelText('Back from Profile'));
  expect(mockDismiss).toHaveBeenCalledTimes(1);
});

test.each(['light', 'dark'] as const)(
  'four labeled tabs and the Quick Log button in %s',
  (mode) => {
    const names = ['index', 'plan', 'life', 'review'];
    const titles = ['Today', 'Plan', 'Life', 'Review'];
    const emit = jest.fn(() => ({ defaultPrevented: false }));
    const navigate = jest.fn();
    const props = {
      state: { index: 1, routes: names.map((name) => ({ name, key: name })) },
      descriptors: Object.fromEntries(
        names.map((name, i) => [name, { options: { title: titles[i] } }]),
      ),
      navigation: { emit, navigate },
    } as unknown as BottomTabBarProps;
    const view = render(wrap(<ShellTabBar {...props} />, mode));
    expect(view.getAllByRole('tab')).toHaveLength(4);
    expect(view.getByRole('tab', { name: 'Plan' }).props.accessibilityState.selected).toBe(true);
    expect(view.getByRole('tab', { name: 'Today' }).props.accessibilityState.selected).toBe(false);
    fireEvent.press(view.getByRole('tab', { name: 'Plan' }));
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.press(view.getByRole('tab', { name: 'Life' }));
    expect(navigate).toHaveBeenCalledWith('life');
    // Today sunrise, Plan calendar, Life four squares, Review three bars.
    for (const icon of ['sunrise', 'cal', 'grid', 'bars'])
      expect(
        view.getByTestId(`daylight-icon-${icon}`, { includeHiddenElements: true }),
      ).toBeTruthy();
    // The tab order: Today, Plan, the + button, Life, Review.
    const order = view
      .getAllByRole(/tab|button/)
      .map((node) => node.props.accessibilityLabel)
      .filter((label: string) =>
        ['Today', 'Plan', 'Open Quick Log', 'Life', 'Review'].includes(label),
      );
    expect(order).toEqual(['Today', 'Plan', 'Open Quick Log', 'Life', 'Review']);
    const add = view.getByRole('button', { name: 'Open Quick Log' });
    expect(StyleSheet.flatten(add.props.style)).toEqual(
      // UI-M1: a 52 pt ink circle inside the bar, not raised.
      expect.objectContaining({ width: 52, height: 52, borderRadius: 26 }),
    );
    // Not raised: no vertical shift, no ring border.
    expect(StyleSheet.flatten(add.props.style)).not.toHaveProperty('transform');
    expect(StyleSheet.flatten(add.props.style)).not.toHaveProperty('borderWidth');
    expect(add.props.accessibilityState?.selected).toBeUndefined();
    fireEvent.press(add);
    fireEvent.press(add);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith(routes.app.quickLog);
  },
);

test('Today catalog targets the generated nested tab index, not the removed app index', () => {
  expect(routes.app.index).toBe('/(app)/(tabs)');
});

test.each(['light', 'dark'] as const)(
  'modern %s modal leaves outside space and dismisses once via backdrop',
  (mode) => {
    const view = render(
      wrap(
        <SecondaryScreen title="Notifications" body="Your notifications go here." modal />,
        mode,
      ),
    );
    const style = StyleSheet.flatten(view.getByTestId('shell-modal-panel').props.style);
    expect(style.width).toBeLessThan(Dimensions.get('window').width - style.marginRight);
    expect(style.marginTop).toBeGreaterThanOrEqual(47);
    expect(style.marginBottom).toBeGreaterThanOrEqual(34);
    expect(style.borderRadius).toBe(createTheme(mode).daylight.radii.sheet);
    fireEvent.press(view.getByText('Your notifications go here.'));
    expect(mockDismiss).not.toHaveBeenCalled();
    fireEvent.press(view.getByRole('button', { name: 'Dismiss Notifications' }));
    fireEvent.press(view.getByLabelText('Back from Notifications'));
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  },
);

test.each(['Profile', 'Notifications'])(
  '%s stays mounted until its rightward close animation finishes',
  (title) => {
    mockHoldAnimation = true;
    const view = render(wrap(<SecondaryScreen title={title} body="Placeholder" modal />));
    fireEvent.press(view.getByLabelText(`Back from ${title}`));
    expect(mockDismiss).not.toHaveBeenCalled();
    expect(view.getByTestId('shell-modal-panel')).toBeTruthy();
    fireEvent.press(view.getByLabelText(`Dismiss ${title}`));
    expect(mockDismiss).not.toHaveBeenCalled();
    act(() => mockFinishAnimation?.(true));
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  },
);

test('Profile shows the name, hides legal rows without URLs, and opens them when present', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  const client = new QueryClient();
  const profile = () => (
    <QueryClientProvider client={client}>
      <ProfileScreen />
    </QueryClientProvider>
  );
  mockPolicy = { mode: 'deferred', legalConsentRequired: false };
  const none = render(wrap(profile()));
  expect(none.getByText('Alex Taylor')).toBeTruthy();
  expect(none.queryByRole('button', { name: /Terms of Service/ })).toBeNull();
  expect(none.queryByRole('button', { name: /Privacy Policy/ })).toBeNull();
  expect(none.queryByText('Your profile content goes here.')).toBeNull();
  none.unmount();
  mockPolicy = {
    mode: 'required',
    legalConsentRequired: true,
    termsVersion: '1',
    termsUrl: 'https://example.com/terms',
    privacyVersion: '1',
    privacyUrl: '',
  };
  const some = render(wrap(profile()));
  expect(some.queryByRole('button', { name: /Privacy Policy/ })).toBeNull();
  fireEvent.press(some.getByRole('button', { name: /Terms of Service/ }));
  await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://example.com/terms'));
});

test('Profile runs session logout once while busy and clears cached account data', async () => {
  let finish!: () => void;
  mockLogout.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const client = new QueryClient();
  const clear = jest.spyOn(client, 'clear');
  const view = render(
    wrap(
      <QueryClientProvider client={client}>
        <ProfileScreen />
      </QueryClientProvider>,
    ),
  );
  fireEvent.press(view.getByRole('button', { name: 'Log Out' }));
  fireEvent.press(view.getByRole('button', { name: 'Log Out' }));
  expect(mockLogout).toHaveBeenCalledTimes(1);
  expect(view.getByRole('button', { name: 'Log Out' }).props.accessibilityState.disabled).toBe(
    true,
  );
  await act(async () => finish());
  expect(clear).toHaveBeenCalledTimes(1);
});

test('Profile logout failure displays a safe retryable error', async () => {
  mockLogout.mockRejectedValueOnce(new Error('private sentinel'));
  const view = render(
    wrap(
      <QueryClientProvider client={new QueryClient()}>
        <ProfileScreen />
      </QueryClientProvider>,
    ),
  );
  fireEvent.press(view.getByRole('button', { name: 'Log Out' }));
  await waitFor(() => expect(view.getByRole('alert')).toBeTruthy());
  expect(view.queryByText('private sentinel')).toBeNull();
  expect(view.getByRole('button', { name: 'Log Out' }).props.accessibilityState.disabled).toBe(
    false,
  );
});

const profileView = (mode: 'light' | 'dark' = 'light') =>
  render(
    wrap(
      <QueryClientProvider client={new QueryClient()}>
        <ProfileScreen />
      </QueryClientProvider>,
      mode,
    ),
  );

test.each(['light', 'dark'] as const)('Profile shows only rows that work, in %s', (mode) => {
  mockPolicy = {
    mode: 'required',
    legalConsentRequired: true,
    termsVersion: '1',
    termsUrl: 'https://example.com/terms',
    privacyVersion: '1',
    privacyUrl: 'https://example.com/privacy',
  };
  const view = profileView(mode);
  expect(view.getByRole('header', { name: 'Profile' })).toBeTruthy();
  const rows = view
    .getAllByRole('button')
    .map((button) => button.props.accessibilityLabel as string)
    .filter((label) => !/^(Back from|Dismiss)/.test(label));
  expect(rows).toEqual(['Privacy and data', 'Terms of Service', 'Privacy Policy', 'Log Out']);
  expect(view.getByText('Alex Taylor')).toBeTruthy();
  for (const later of [
    'Free plan',
    'Life areas',
    'Notifications',
    'Region and units',
    'Appearance',
    'Delete account',
  ])
    expect(view.queryByText(later)).toBeNull();
});

test('Profile with no name shows the avatar alone and no empty name line', () => {
  mockPolicy = { mode: 'deferred', legalConsentRequired: false };
  const view = render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider preference="light">
        <SessionProvider
          state={{
            status: 'signedIn',
            account: { accountId: 'fixture', onboardingRequired: false },
          }}
        >
          <QueryClientProvider client={new QueryClient()}>
            <ProfileScreen />
          </QueryClientProvider>
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  // The avatar is decorative (hidden from VoiceOver), so look for it explicitly.
  expect(view.getByText('POS', { includeHiddenElements: true })).toBeTruthy();
  expect(view.queryByText('Alex Taylor')).toBeNull();
  // Privacy and data and Log Out remain, and the legal rows are absent.
  expect(view.getByRole('button', { name: 'Privacy and data' })).toBeTruthy();
  expect(view.queryByRole('button', { name: /Terms of Service/ })).toBeNull();
});

test('Profile hides only the legal row whose link is missing', () => {
  mockPolicy = {
    mode: 'required',
    legalConsentRequired: true,
    termsVersion: '1',
    termsUrl: '',
    privacyVersion: '1',
    privacyUrl: 'https://example.com/privacy',
  };
  const view = profileView();
  expect(view.queryByRole('button', { name: /Terms of Service/ })).toBeNull();
  expect(view.getByRole('button', { name: /Privacy Policy/ })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Privacy and data' })).toBeTruthy();
});

test('a legal link that cannot be opened shows a safe message', async () => {
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false);
  mockPolicy = {
    mode: 'required',
    legalConsentRequired: true,
    termsVersion: '1',
    termsUrl: 'https://example.com/terms',
    privacyVersion: '1',
    privacyUrl: 'https://example.com/privacy',
  };
  const view = profileView();
  fireEvent.press(view.getByRole('button', { name: /Terms of Service/ }));
  await waitFor(() =>
    expect(view.getByText('We couldn’t open that document. Try again.')).toBeTruthy(),
  );
});

test('Log Out is its own card and shows the busy spinner while it works', async () => {
  let finish!: () => void;
  mockLogout.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  mockPolicy = { mode: 'deferred', legalConsentRequired: false };
  const view = profileView();
  expect(view.queryByText(/^We couldn’t finish signing out/)).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Log Out' }));
  expect(view.getByRole('button', { name: 'Log Out' }).props.accessibilityState).toMatchObject({
    disabled: true,
  });
  await act(async () => finish());
  expect(view.getByRole('button', { name: 'Log Out' }).props.accessibilityState.disabled).toBe(
    false,
  );
});

test('Privacy and data opens from Profile and shows its two notes', () => {
  mockPolicy = { mode: 'deferred', legalConsentRequired: false };
  const view = profileView();
  fireEvent.press(view.getByRole('button', { name: 'Privacy and data' }));
  expect(mockNavigate).toHaveBeenCalledWith(routes.app.privacy);
  view.unmount();
  const screen = render(
    wrap(
      <QueryClientProvider client={new QueryClient()}>
        <PrivacyDataScreen />
      </QueryClientProvider>,
    ),
  );
  expect(screen.getByRole('header', { name: 'Privacy and data' })).toBeTruthy();
  expect(
    screen.getByText('Voice is turned into text on your iPhone. POS never keeps your audio.'),
  ).toBeTruthy();
  expect(
    screen.getByText('Your plan is stored with your account and is never sold or used for ads.'),
  ).toBeTruthy();
  // No legal links in this policy, so no legal card.
  expect(screen.queryByRole('button', { name: /Terms of Service|Privacy Policy/ })).toBeNull();
});

test('Privacy and data shows the same legal rows, opens them, and Back returns to Profile', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  mockPolicy = {
    mode: 'required',
    legalConsentRequired: true,
    termsVersion: '1',
    termsUrl: 'https://example.com/terms',
    privacyVersion: '1',
    privacyUrl: 'https://example.com/privacy',
  };
  const view = render(
    wrap(
      <QueryClientProvider client={new QueryClient()}>
        <PrivacyDataScreen />
      </QueryClientProvider>,
    ),
  );
  fireEvent.press(view.getByRole('button', { name: /Privacy Policy/ }));
  await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://example.com/privacy'));
  expect(view.getByRole('button', { name: /Terms of Service/ })).toBeTruthy();
  // A side panel like Profile: Back slides it away, then it is dismissed and Profile is under it.
  fireEvent.press(view.getByLabelText('Back from Privacy and data'));
  expect(mockDismiss).toHaveBeenCalledTimes(1);
  expect(mockBack).not.toHaveBeenCalled();
});
