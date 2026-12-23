import { act, render } from '@testing-library/react-native';

import type { SessionState } from '@/features/auth/session/sessionState';
import type { ReminderTapResponse } from '@/services/reminders';
import { SessionRemindersGuard } from './SessionRemindersGuard';

let mockSession: SessionState = { status: 'restoring' };
const mockNavigate = jest.fn();
let mockNavKey: string | undefined = 'root';
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useRootNavigationState: () => (mockNavKey ? { key: mockNavKey } : undefined),
}));
jest.mock('@/features/auth/session', () => ({ useSession: () => mockSession }));

const mockEngine = {
  cancelAll: jest.fn().mockResolvedValue({ ok: true }),
};
const mockSetAccount = jest.fn();
jest.mock('./appEngine', () => ({
  getAppReminderEngine: () => mockEngine,
  setReminderAccount: (a: string | null) => mockSetAccount(a),
}));
const mockClearAlerts = jest.fn().mockResolvedValue(undefined);
jest.mock('./storage', () => ({ alertStore: { clearAll: () => mockClearAlerts() } }));

let mockListener: ((t: ReminderTapResponse) => void) | undefined;
const mockInstall = jest.fn().mockResolvedValue(true);
const mockClear = jest.fn().mockResolvedValue(true);
const mockSubscribe = jest.fn(async (l: (t: ReminderTapResponse) => void) => {
  mockListener = l;
  return () => undefined;
});
jest.mock('@/services/reminders', () => ({
  installForegroundBannerHandler: (...a: unknown[]) => mockInstall(...a),
  clearForegroundHandler: (...a: unknown[]) => mockClear(...a),
  tapSource: {
    initial: jest.fn().mockResolvedValue(null),
    subscribe: (l: (t: ReminderTapResponse) => void) => mockSubscribe(l),
    clear: jest.fn().mockResolvedValue(undefined),
  },
}));

const ITEM = '0b5c8c0e-6a3b-4c7e-9c53-1f1b4f1f2a10';
const tap: ReminderTapResponse = {
  identifier: `pos.v1:acct1:plan.item_starting_soon:${ITEM}`,
  data: { v: 1, target: { screen: 'plan_item', itemId: ITEM } },
  key: 'k',
};
const signedIn: SessionState = {
  status: 'signedIn',
  account: { accountId: 'acct1', onboardingRequired: false },
};
const flush = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

const original = process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
beforeEach(() => {
  jest.clearAllMocks();
  mockListener = undefined;
  mockNavKey = 'root';
  mockSession = { status: 'restoring' };
});
afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  else process.env.EXPO_PUBLIC_REMINDERS_ENABLED = original;
});

describe('SessionRemindersGuard', () => {
  describe('flag on', () => {
    beforeEach(() => {
      process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
    });

    it('sets the banner handler for the signed-in app and the account', async () => {
      mockSession = signedIn;
      render(<SessionRemindersGuard />);
      await flush();
      expect(mockInstall).toHaveBeenCalledWith('app');
      expect(mockSetAccount).toHaveBeenCalledWith('acct1');
      expect(mockEngine.cancelAll).not.toHaveBeenCalled();
    });

    it('a tap with POS running opens the item once', async () => {
      mockSession = signedIn;
      render(<SessionRemindersGuard />);
      await flush();
      act(() => mockListener?.(tap));
      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: '/(app)/plan-item',
        params: { id: ITEM },
      });
    });

    it('signed out: cancels all, clears the alert record, never navigates for a tap', async () => {
      mockSession = { status: 'signedOut' };
      render(<SessionRemindersGuard />);
      await flush();
      act(() => mockListener?.(tap));
      expect(mockEngine.cancelAll).toHaveBeenCalledTimes(1);
      expect(mockClearAlerts).toHaveBeenCalledTimes(1);
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('restoration failed keeps every reminder', async () => {
      mockSession = { status: 'restorationFailed', reason: 'offline' };
      render(<SessionRemindersGuard />);
      await flush();
      expect(mockEngine.cancelAll).not.toHaveBeenCalled();
      expect(mockClearAlerts).not.toHaveBeenCalled();
    });

    it('holds a tap until the navigator is ready', async () => {
      mockSession = signedIn;
      mockNavKey = undefined;
      const view = render(<SessionRemindersGuard />);
      await flush();
      act(() => mockListener?.(tap));
      expect(mockNavigate).not.toHaveBeenCalled();
      mockNavKey = 'root';
      view.rerender(<SessionRemindersGuard />);
      expect(mockNavigate).toHaveBeenCalledTimes(1);
    });
  });

  describe('flag off', () => {
    beforeEach(() => {
      delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
    });

    it('no handler, no account, no tap handling; leftovers cancelled once at sign-in', async () => {
      mockSession = signedIn;
      const view = render(<SessionRemindersGuard />);
      await flush();
      view.rerender(<SessionRemindersGuard />);
      expect(mockEngine.cancelAll).toHaveBeenCalledTimes(1);
      expect(mockInstall).not.toHaveBeenCalled();
      expect(mockSetAccount).not.toHaveBeenCalledWith('acct1');
      expect(mockSubscribe).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });
});
