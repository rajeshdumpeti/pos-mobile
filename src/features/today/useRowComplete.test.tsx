import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppState } from 'react-native';
import type { ReactNode } from 'react';
import type { SessionState } from '@/features/auth/session';
import { ApiError } from '@/api';
import * as Haptics from 'expo-haptics';
import { PlanningProvider } from './PlanningProvider';
import { useRowComplete } from './useRowComplete';
import { todayFixture, itemFixture, itemId, accountA } from './testFixtures';
import type { PlanningService } from './service';
let mockState: SessionState = {
  status: 'signedIn',
  account: { accountId: accountA, onboardingRequired: false },
};
let mockConnectivity = 'online';
const mockClear = jest.fn(),
  mockRefreshSession = jest.fn();
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({
    session: { getState: () => mockState, clear: mockClear, refresh: mockRefreshSession },
    getAccessCredential: () => 'test-access',
  }),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => mockConnectivity,
}));
const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  const service: jest.Mocked<PlanningService> = {
    selectedDate: jest.fn(),
    board: jest.fn(),
    reopen: jest.fn(),
    remove: jest.fn(),
    today: jest.fn().mockResolvedValue(todayFixture()),
    get: jest.fn().mockResolvedValue(itemFixture()),
    create: jest.fn().mockResolvedValue(itemFixture()),
    update: jest.fn().mockResolvedValue(itemFixture({ version: 2 })),
    complete: jest
      .fn()
      .mockResolvedValue(
        itemFixture({ version: 2, is_priority: false, completed_at: '2026-10-02T15:00:00Z' }),
      ),
  };
  const wrapper = ({ children }: { children: ReactNode }) => {
    const account = mockState.status === 'signedIn' ? mockState.account.accountId : accountA;
    return (
      <QueryClientProvider client={client}>
        <PlanningProvider key={account} account={account} service={service}>
          {children}
        </PlanningProvider>
      </QueryClientProvider>
    );
  };
  return { client, service, wrapper };
}
beforeEach(() => {
  mockState = { status: 'signedIn', account: { accountId: accountA, onboardingRequired: false } };
  mockConnectivity = 'online';
  jest.clearAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
});
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  jest.restoreAllMocks();
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
test('loads the latest item first and completes with that version, never a guessed one', async () => {
  const { service, wrapper } = setup();
  service.get.mockResolvedValue(itemFixture({ version: 7 }));
  const { result } = renderHook(() => useRowComplete(itemId), { wrapper });
  await act(async () => {
    await result.current.complete();
  });
  expect(service.get).toHaveBeenCalledTimes(1);
  expect(service.complete).toHaveBeenCalledWith('test-access', itemId, 7);
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
});
test('a version conflict opens the review gate and the next press completes nothing', async () => {
  const { service, wrapper } = setup();
  service.complete.mockRejectedValue(
    new ApiError('http', 'Conflict', { status: 409, code: 'plan_item_state_conflict' }),
  );
  const { result } = renderHook(() => useRowComplete(itemId), { wrapper });
  await act(async () => {
    await result.current.complete();
  });
  await waitFor(() => expect(result.current.reviewRequired).toBe(true));
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  service.complete.mockClear();
  await act(async () => {
    await result.current.complete();
  });
  expect(service.complete).not.toHaveBeenCalled();
});
test('an item already completed elsewhere sends nothing', async () => {
  const { service, wrapper } = setup();
  service.get.mockResolvedValue(itemFixture({ completed_at: '2026-10-02T15:00:00Z', version: 3 }));
  const { result } = renderHook(() => useRowComplete(itemId), { wrapper });
  await act(async () => {
    await result.current.complete();
  });
  expect(service.complete).not.toHaveBeenCalled();
});
test('offline sends and loads nothing and says so', async () => {
  mockConnectivity = 'offline';
  const { service, wrapper } = setup();
  const { result } = renderHook(() => useRowComplete(itemId), { wrapper });
  await act(async () => {
    await result.current.complete();
  });
  expect(service.get).not.toHaveBeenCalled();
  expect(service.complete).not.toHaveBeenCalled();
  expect(result.current.failure).toBeTruthy();
});
test('a failed load never completes', async () => {
  const { service, wrapper } = setup();
  service.get.mockRejectedValue(new ApiError('network', 'Offline'));
  const { result } = renderHook(() => useRowComplete(itemId), { wrapper });
  await act(async () => {
    await result.current.complete();
  });
  expect(service.complete).not.toHaveBeenCalled();
  expect(result.current.failure).toBeTruthy();
});
