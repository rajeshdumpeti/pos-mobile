import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { SavedItemListener } from '@/features/today/savedItems';
import type { PlanItem } from '@/features/today/types';
import { RemindersProvider } from './RemindersProvider';

let mockPath = '/';
let mockSheets = 0;
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  usePathname: () => mockPath,
}));
jest.mock('@/design-system/daylight', () => ({ useOpenSheetCount: () => mockSheets }));
jest.mock('@/navigation', () => ({
  routes: { app: { notificationPermission: '/(app)/notification-permission' } },
}));

let mockAuthorization = 'notDetermined';
jest.mock('@/features/notification-permission/platform', () => ({
  notificationPermissionAdapter: {
    check: jest.fn(async () => ({ authorization: mockAuthorization, canAskAgain: true })),
  },
}));
let mockAllowed = false;
const mockEngine = {
  upsert: jest.fn().mockResolvedValue({ ok: true, status: 'scheduled' }),
  cancel: jest.fn().mockResolvedValue({ ok: true, status: 'cancelled' }),
  reconcile: jest.fn().mockResolvedValue({ ok: true, status: 'scheduled' }),
  cancelAll: jest.fn(),
};
jest.mock('./appEngine', () => ({
  getAppReminderEngine: () => mockEngine,
  isNotificationAllowed: async () => mockAllowed,
}));
jest.mock('@/services/reminders', () => ({
  localReminderAdapter: { listPending: jest.fn().mockResolvedValue({ ok: true, items: [] }) },
}));

let mockListener: SavedItemListener | undefined;
const selectedDate = jest.fn();
const mockPlanning = {
  account: 'acct1',
  current: () => true,
  credential: () => 'cred',
  service: { selectedDate: (...a: unknown[]) => selectedDate(...a) },
  onSaved: (l: SavedItemListener) => {
    mockListener = l;
    return () => {
      mockListener = undefined;
    };
  },
};
jest.mock('@/features/today/PlanningProvider', () => ({ usePlanning: () => mockPlanning }));
jest.mock('@/features/today/time', () => ({
  ...jest.requireActual('@/features/today/time'),
  resolveTimeZone: () => 'America/New_York',
}));

const emptyPage = { items: [], page: { has_more: false, next_cursor: null } };
const flush = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
const future = (min: number): PlanItem => ({
  id: '0b5c8c0e-6a3b-4c7e-9c53-1f1b4f1f2a10',
  title: 'Dentist',
  scheduled_for_date: '2026-06-10',
  timezone: 'America/New_York',
  scheduled_start_at: new Date(Date.now() + min * 60_000).toISOString(),
  scheduled_end_at: null,
  is_priority: false,
  completed_at: null,
  created_at: '2026-06-10T00:00:00Z',
  updated_at: '2026-06-10T00:00:00Z',
  version: 1,
});

let appStateListener: ((s: string) => void) | undefined;
const original = process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockPath = '/';
  mockSheets = 0;
  mockAuthorization = 'notDetermined';
  mockAllowed = false;
  mockListener = undefined;
  selectedDate.mockResolvedValue(emptyPage);
  appStateListener = undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _: string,
    l: (s: string) => void,
  ) => {
    appStateListener = l;
    return { remove: jest.fn() };
  }) as never);
  process.env.EXPO_PUBLIC_REMINDERS_ENABLED = 'true';
});
afterEach(() => {
  jest.restoreAllMocks();
  if (original === undefined) delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
  else process.env.EXPO_PUBLIC_REMINDERS_ENABLED = original;
});

describe('RemindersProvider', () => {
  it('flag off: no sync, no scheduling, no prompt, no listener', async () => {
    delete process.env.EXPO_PUBLIC_REMINDERS_ENABLED;
    render(<RemindersProvider />);
    await flush();
    expect(selectedDate).not.toHaveBeenCalled();
    expect(mockEngine.reconcile).not.toHaveBeenCalled();
    expect(mockEngine.upsert).not.toHaveBeenCalled();
    expect(mockListener).toBeUndefined();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('syncs on sign-in or cold start: 7 dates, then reconcile and the morning reminder', async () => {
    render(<RemindersProvider />);
    await flush();
    expect(selectedDate).toHaveBeenCalledTimes(7);
    expect(mockEngine.reconcile).toHaveBeenCalledTimes(1);
    expect(mockEngine.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ typeId: 'today.plan_your_day' }),
    );
  });

  it('returning to the foreground syncs at most once every 15 minutes', async () => {
    render(<RemindersProvider />);
    await flush();
    act(() => appStateListener?.('active'));
    await flush();
    expect(mockEngine.reconcile).toHaveBeenCalledTimes(1);
  });

  it('does not ask for permission at launch', async () => {
    render(<RemindersProvider />);
    await flush();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('a confirmed save schedules the reminder, then opens the permission screen once', async () => {
    render(<RemindersProvider />);
    await flush();
    mockEngine.upsert.mockClear();
    await act(async () => {
      mockListener?.({ kind: 'create', item: future(60) });
    });
    await flush();
    expect(mockEngine.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ typeId: 'plan.item_starting_soon' }),
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/(app)/notification-permission');
    // a second save: never again by itself ("Not now" and every other choice)
    await act(async () => {
      mockListener?.({ kind: 'update', item: future(90) });
    });
    await flush();
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it('waits while a sheet or form is open, then opens when Today or Plan is clear', async () => {
    mockSheets = 1;
    const view = render(<RemindersProvider />);
    await flush();
    await act(async () => {
      mockListener?.({ kind: 'create', item: future(60) });
    });
    await flush();
    expect(mockNavigate).not.toHaveBeenCalled();
    mockPath = '/plan-item-new';
    mockSheets = 0;
    view.rerender(<RemindersProvider />);
    await flush();
    expect(mockNavigate).not.toHaveBeenCalled(); // a form is open
    mockPath = '/plan';
    view.rerender(<RemindersProvider />);
    await flush();
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it('does not prompt when permission is denied, or for a save with no future start', async () => {
    mockAuthorization = 'denied';
    render(<RemindersProvider />);
    await flush();
    await act(async () => {
      mockListener?.({ kind: 'create', item: future(60) });
    });
    await flush();
    expect(mockNavigate).not.toHaveBeenCalled();

    mockAuthorization = 'notDetermined';
    await act(async () => {
      mockListener?.({ kind: 'create', item: future(-30) });
    });
    await flush();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('when the user comes back from the permission screen with permission allowed, it syncs immediately', async () => {
    mockPath = '/(app)/notification-permission';
    const view = render(<RemindersProvider />);
    await flush();
    selectedDate.mockClear();
    mockEngine.reconcile.mockClear();
    mockAllowed = true;
    mockPath = '/';
    view.rerender(<RemindersProvider />);
    await flush();
    expect(selectedDate).toHaveBeenCalledTimes(7);
    expect(mockEngine.reconcile).toHaveBeenCalledTimes(1);
  });

  it('a save does not wait for reminder work and a failing engine changes nothing', async () => {
    mockEngine.upsert.mockRejectedValue(new Error('engine down'));
    render(<RemindersProvider />);
    await flush();
    await expect(
      act(async () => {
        mockListener?.({ kind: 'create', item: future(60) });
      }),
    ).resolves.toBeUndefined();
  });
});
