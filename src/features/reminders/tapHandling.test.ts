import type { SessionState } from '@/features/auth/session/sessionState';
import type { ReminderTapResponse, TapSource } from '@/services/reminders';
import { createTapHandler, targetToRoute } from './tapHandling';

const ITEM = '0b5c8c0e-6a3b-4c7e-9c53-1f1b4f1f2a10';
const tap = (over: Partial<ReminderTapResponse> = {}, account = 'acct1'): ReminderTapResponse => ({
  identifier: `pos.v1:${account}:plan.item_starting_soon:${ITEM}`,
  data: {
    v: 1,
    typeId: 't',
    entityId: ITEM,
    instant: null,
    target: { screen: 'plan_item', itemId: ITEM },
  },
  key: 'k1',
  ...over,
});
const signedIn = (onboardingRequired = false): SessionState => ({
  status: 'signedIn',
  account: { accountId: 'acct1', onboardingRequired },
});

function setup(initial: SessionState = signedIn(), initialTap: ReminderTapResponse | null = null) {
  let session = initial;
  let ready = true;
  let listener: ((t: ReminderTapResponse) => void) | undefined;
  const source: TapSource = {
    initial: jest.fn(async () => initialTap),
    subscribe: jest.fn(async (l) => {
      listener = l;
      return () => {
        listener = undefined;
      };
    }),
    clear: jest.fn(async () => undefined),
  };
  const navigate = jest.fn();
  const handler = createTapHandler({
    source,
    getSession: () => session,
    navigationReady: () => ready,
    navigate,
    today: () => '2026-06-10',
  });
  return {
    handler,
    navigate,
    source,
    emit: (t: ReminderTapResponse) => listener?.(t),
    setSession: (s: SessionState) => {
      session = s;
      handler.process();
    },
    setReady: (r: boolean) => {
      ready = r;
      handler.process();
    },
  };
}

describe('tap handling', () => {
  it('with POS open or in the background: opens the item once and clears the response', async () => {
    const t = setup();
    await t.handler.start();
    t.emit(tap());
    t.emit(tap()); // the same tap again
    expect(t.navigate).toHaveBeenCalledTimes(1);
    expect(t.navigate).toHaveBeenCalledWith({ pathname: '/(app)/plan-item', params: { id: ITEM } });
    expect(t.source.clear).toHaveBeenCalled();
  });

  it('fully closed: the launching tap waits for the session, then navigates once', async () => {
    const t = setup({ status: 'restoring' }, tap());
    await t.handler.start();
    expect(t.navigate).not.toHaveBeenCalled();
    t.setSession({ status: 'restorationFailed', reason: 'offline' });
    expect(t.navigate).not.toHaveBeenCalled(); // still waiting, not dropped
    t.setSession(signedIn());
    t.setSession(signedIn());
    expect(t.navigate).toHaveBeenCalledTimes(1);
  });

  it('waits for onboarding and for the navigator', async () => {
    const t = setup(signedIn(true), tap());
    t.setReady(false);
    await t.handler.start();
    expect(t.navigate).not.toHaveBeenCalled();
    t.setSession(signedIn(false));
    expect(t.navigate).not.toHaveBeenCalled(); // navigator not ready yet
    t.setReady(true);
    expect(t.navigate).toHaveBeenCalledTimes(1);
  });

  it("plan_today opens Plan on today's date", async () => {
    const t = setup();
    await t.handler.start();
    t.emit(tap({ data: { v: 1, target: { screen: 'plan_today' } }, key: 'k2' }));
    expect(t.navigate).toHaveBeenCalledWith({
      pathname: '/(app)/(tabs)/plan',
      params: { selectedDate: '2026-06-10', jump: 'k2' },
    });
  });

  it('signed out: shows only sign-in and drops the tap for good', async () => {
    const t = setup({ status: 'signedOut' }, tap());
    await t.handler.start();
    expect(t.navigate).not.toHaveBeenCalled();
    expect(t.source.clear).toHaveBeenCalled();
    t.setSession(signedIn()); // signing in later does not resurrect it
    expect(t.navigate).not.toHaveBeenCalled();
  });

  it('ignores bad data, unknown versions and unknown targets', async () => {
    const t = setup();
    await t.handler.start();
    t.emit(tap({ data: { v: 9, target: { screen: 'plan_today' } }, key: 'a' }));
    t.emit(tap({ data: { v: 1, target: { screen: 'settings' } }, key: 'b' }));
    t.emit(tap({ data: null, key: 'c' }));
    t.emit(
      tap({ data: { v: 1, target: { screen: 'plan_item', itemId: 'not-a-uuid' } }, key: 'd' }),
    );
    expect(t.navigate).not.toHaveBeenCalled();
  });

  it('ignores a reminder that belongs to another account', async () => {
    const t = setup();
    await t.handler.start();
    t.emit(tap({}, 'someone-else'));
    expect(t.navigate).not.toHaveBeenCalled();
  });

  it('stops listening when stopped', async () => {
    const t = setup();
    await t.handler.start();
    t.handler.stop();
    t.emit(tap());
    expect(t.navigate).not.toHaveBeenCalled();
  });

  it('builds closed routes only', () => {
    expect(targetToRoute({ screen: 'training' }, '2026-06-10', 'n').pathname).toBe(
      '/(app)/workout/training',
    );
    expect(targetToRoute({ screen: 'plan_item', itemId: ITEM }, '2026-06-10', 'n').pathname).toBe(
      '/(app)/plan-item',
    );
  });
});
