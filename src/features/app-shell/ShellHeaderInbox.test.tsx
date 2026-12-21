import { render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/design-system/theme';
import { SessionProvider } from '@/features/auth/session';

import { ShellHeader } from './ShellHeader';

let mockBadge: { data?: { unread_count: number }; stale?: boolean } | undefined;
let mockHasInbox = true;
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@/features/notifications/InboxProvider', () => ({
  useHasInboxScope: () => mockHasInbox,
  useInboxBadge: () => mockBadge,
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  useRouter: () => ({ navigate: jest.fn() }),
}));

const view = (mode: 'light' | 'dark') =>
  render(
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
            account: {
              accountId: 'fixture',
              displayName: 'Alex Taylor',
              onboardingRequired: false,
            },
          }}
        >
          <ShellHeader title="Today" />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );

beforeEach(() => {
  mockHasInbox = true;
  mockBadge = undefined;
});

describe.each(['light', 'dark'] as const)('the bell, %s', (mode) => {
  test('an unread count shows as a dot, and the spoken label still says the count', () => {
    mockBadge = { data: { unread_count: 3 } };
    const header = view(mode);
    expect(header.getByRole('button', { name: 'Open Notifications, 3 unread' })).toBeTruthy();
    expect(header.getByTestId('screen-header-unread-dot', { hidden: true })).toBeTruthy();
    expect(header.queryByText('3')).toBeNull();
  });

  test('a large count is spoken in full; no number is drawn', () => {
    mockBadge = { data: { unread_count: 120 } };
    const header = view(mode);
    expect(header.getByRole('button', { name: 'Open Notifications, 120 unread' })).toBeTruthy();
    expect(header.queryByText('99+')).toBeNull();
    expect(header.queryByText('120')).toBeNull();
  });

  test('a count that may be out of date says so', () => {
    mockBadge = { data: { unread_count: 2 }, stale: true };
    const header = view(mode);
    expect(
      header.getByRole('button', {
        name: 'Open Notifications, 2 unread, count may be out of date',
      }),
    ).toBeTruthy();
  });

  test('zero unread has no dot but the label still says 0 unread', () => {
    mockBadge = { data: { unread_count: 0 } };
    const header = view(mode);
    expect(header.getByRole('button', { name: 'Open Notifications, 0 unread' })).toBeTruthy();
    expect(header.queryByTestId('screen-header-unread-dot', { hidden: true })).toBeNull();
  });

  test('an unknown count has no dot and says it is unavailable', () => {
    mockBadge = {};
    const header = view(mode);
    expect(
      header.getByRole('button', { name: 'Open Notifications, unread count unavailable' }),
    ).toBeTruthy();
    expect(header.queryByTestId('screen-header-unread-dot', { hidden: true })).toBeNull();
  });

  test('with no inbox scope the label is the plain one', () => {
    mockHasInbox = false;
    const header = view(mode);
    expect(header.getByRole('button', { name: 'Open Notifications' })).toBeTruthy();
    expect(header.queryByTestId('screen-header-unread-dot', { hidden: true })).toBeNull();
  });
});
