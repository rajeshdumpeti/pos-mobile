import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/design-system/theme';

import { RemindersDebugScreen } from './RemindersDebugScreen';

const mockRedirect = jest.fn();
jest.mock('expo-router', () => ({
  Redirect: (props: { href: string }) => {
    mockRedirect(props.href);
    return null;
  },
}));
jest.mock('@/features/notification-permission/presentation', () => ({
  useNotificationPermission: () => jest.fn(),
}));
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: jest.fn().mockResolvedValue({ authorization: 'authorized', canAskAgain: false }),
    request: jest.fn(),
    openSettings: jest.fn(),
  },
}));
const mockInstall = jest.fn().mockResolvedValue(true);
const mockClear = jest.fn().mockResolvedValue(true);
jest.mock('@/services/reminders', () => ({
  installForegroundBannerHandler: () => mockInstall(),
  clearForegroundHandler: () => mockClear(),
  localReminderAdapter: {
    schedule: jest.fn().mockResolvedValue({ ok: true }),
    cancel: jest.fn().mockResolvedValue({ ok: true }),
    listPending: jest.fn().mockResolvedValue({ ok: true, items: [] }),
  },
}));

const wrap = (node: React.ReactElement) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 320, height: 640 },
      insets: { top: 44, bottom: 34, left: 0, right: 0 },
    }}
  >
    <ThemeProvider preference="light">{node}</ThemeProvider>
  </SafeAreaProvider>
);

const globalWithDev = globalThis as unknown as { __DEV__: boolean };
const original = globalWithDev.__DEV__;
afterEach(() => {
  globalWithDev.__DEV__ = original;
  jest.clearAllMocks();
});

describe('RemindersDebugScreen', () => {
  it('shows every control in __DEV__, sets the handler, and clears it on unmount', async () => {
    globalWithDev.__DEV__ = true;
    const screen = render(wrap(<RemindersDebugScreen />));
    expect(screen.getByTestId('reminders-debug-screen')).toBeTruthy();
    for (const label of [
      'Open permission screen',
      'Remind me in 1 minute',
      'Replace it: move to 2 minutes',
      'Daily reminder 2 minutes from now',
      'Morning reminder in 2 minutes',
      'Schedule 60 reminders (from tomorrow)',
      'Cancel the 1-minute reminder',
      'Cancel all',
    ]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect(await screen.findByText(/Waiting: 0/)).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockInstall).toHaveBeenCalledTimes(1);
    screen.unmount();
    expect(mockClear).toHaveBeenCalledTimes(1);
  });

  it('redirects to Today outside __DEV__ and touches no handler', () => {
    globalWithDev.__DEV__ = false;
    const screen = render(wrap(<RemindersDebugScreen />));
    expect(screen.queryByTestId('reminders-debug-screen')).toBeNull();
    expect(mockRedirect).toHaveBeenCalledWith('/(app)/(tabs)');
    expect(mockInstall).not.toHaveBeenCalled();
  });
});
