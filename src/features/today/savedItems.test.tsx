import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppState } from 'react-native';
import type { ReactNode } from 'react';
import type { SessionState } from '@/features/auth/session';
import { PlanningProvider, usePlanning } from './PlanningProvider';
import { usePlanMutations } from './usePlanMutations';
import { itemFixture, itemId, accountA, accountB } from './testFixtures';
import type { PlanningService } from './service';
import type { SavedItemEvent } from './savedItems';

let mockState: SessionState = {
  status: 'signedIn',
  account: { accountId: accountA, onboardingRequired: false },
};
jest.mock('@/features/auth/integration', () => ({
  useAuthenticationCapabilities: () => ({
    session: { getState: () => mockState, clear: jest.fn(), refresh: jest.fn() },
    getAccessCredential: () => 'test-access',
  }),
}));
jest.mock('@/features/auth/integration/useConnectivity', () => ({
  useAuthenticationConnectivity: () => 'online',
}));

function setup(overrides: Partial<PlanningService> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const service = {
    selectedDate: jest.fn(),
    today: jest.fn(),
    get: jest.fn().mockResolvedValue(itemFixture()),
    create: jest.fn().mockResolvedValue(itemFixture()),
    update: jest.fn().mockResolvedValue(itemFixture({ version: 2 })),
    complete: jest
      .fn()
      .mockResolvedValue(itemFixture({ version: 2, completed_at: '2026-10-02T15:00:00Z' })),
    ...overrides,
  } as unknown as jest.Mocked<PlanningService>;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <PlanningProvider account={accountA} service={service}>
        {children}
      </PlanningProvider>
    </QueryClientProvider>
  );
  return { service, wrapper, client };
}

beforeEach(() => {
  mockState = { status: 'signedIn', account: { accountId: accountA, onboardingRequired: false } };
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
});
afterEach(() => jest.restoreAllMocks());

describe('confirmed saves reach the single reminder hook', () => {
  it('announces create, update and complete made straight on planning.service (Voice, Plan my day)', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => usePlanning(), { wrapper });
    const events: SavedItemEvent[] = [];
    result.current.onSaved((e) => events.push(e));
    await act(async () => {
      await result.current.service.create('c', {} as never, 'key');
      await result.current.service.update('c', itemId, {} as never);
      await result.current.service.complete('c', itemId, 1);
    });
    await waitFor(() =>
      expect(events.map((e) => e.kind)).toEqual(['create', 'update', 'complete']),
    );
    expect(events[0]!.item.id).toBe(itemId);
  });

  it("announces saves made through the screens' mutation hooks (New item, Quick Log, Do it later, row and detail complete)", async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => ({ p: usePlanning(), m: usePlanMutations(itemId) }), {
      wrapper,
    });
    const events: SavedItemEvent[] = [];
    result.current.p.onSaved((e) => events.push(e));
    await act(async () => {
      await result.current.m.create({ title: 'New', scheduled_for_date: '2026-10-02' } as never);
      await result.current.m.update({ title: 'Later' } as never);
      await result.current.m.complete(1);
    });
    await waitFor(() =>
      expect(events.map((e) => e.kind)).toEqual(['create', 'update', 'complete']),
    );
  });

  it('a failed save announces nothing and the error is unchanged', async () => {
    const boom = new Error('server said no');
    const { wrapper } = setup({ create: jest.fn().mockRejectedValue(boom) });
    const { result } = renderHook(() => usePlanning(), { wrapper });
    const listener = jest.fn();
    result.current.onSaved(listener);
    await expect(result.current.service.create('c', {} as never, 'k')).rejects.toBe(boom);
    await new Promise((r) => setTimeout(r, 10));
    expect(listener).not.toHaveBeenCalled();
  });

  it('a reminder failure does not change, block or delay the save', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => usePlanning(), { wrapper });
    let release!: () => void;
    result.current.onSaved(() => {
      throw new Error('listener broke');
    });
    result.current.onSaved(
      () =>
        new Promise<void>((resolve) => {
          release = resolve; // a listener that never finishes
        }) as unknown as void,
    );
    const saved = await result.current.service.create('c', {} as never, 'k'); // resolves anyway
    expect(saved.id).toBe(itemId);
    release?.();
  });

  it('ignores a save that confirms after sign-out or an account change', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => usePlanning(), { wrapper });
    const listener = jest.fn();
    result.current.onSaved(listener);
    mockState = { status: 'signedOut' };
    await result.current.service.create('c', {} as never, 'k');
    mockState = { status: 'signedIn', account: { accountId: accountB, onboardingRequired: false } };
    await result.current.service.update('c', itemId, {} as never);
    await new Promise((r) => setTimeout(r, 10));
    expect(listener).not.toHaveBeenCalled();
  });

  it('stops announcing after unsubscribe', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => usePlanning(), { wrapper });
    const listener = jest.fn();
    const off = result.current.onSaved(listener);
    off();
    await result.current.service.create('c', {} as never, 'k');
    await new Promise((r) => setTimeout(r, 10));
    expect(listener).not.toHaveBeenCalled();
  });
});
