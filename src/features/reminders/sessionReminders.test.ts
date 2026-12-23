import type { SessionState } from '@/features/auth/session/sessionState';
import { createSessionReminders } from './sessionReminders';
import { FakeAdapter, mockEngine, realEngine } from './testFakes';
import { createAlertStore, type KeyValue } from './storage';

const signedIn = (accountId: string, onboardingRequired = false): SessionState => ({
  status: 'signedIn',
  account: { accountId, onboardingRequired },
});

function setup(flag = true) {
  const order: string[] = [];
  const engine = mockEngine();
  engine.cancelAll.mockImplementation(async () => {
    order.push('cancelAll');
    return { ok: true, status: 'cancelled' };
  });
  const alerts = {
    clearAll: jest.fn(async () => {
      order.push('clearAlerts');
    }),
  };
  const setAccount = jest.fn((a: string | null) => void order.push(`account:${a}`));
  const handler = { acquire: jest.fn(), release: jest.fn() };
  const c = createSessionReminders({ engine, alerts, setAccount, flagOn: () => flag, handler });
  return { c, engine, alerts, setAccount, handler, order };
}

describe('session reminders', () => {
  it('signed out: cancels everything, clears the alert record, drops the account', () => {
    const t = setup();
    t.c.onSession(signedIn('a'));
    t.c.onSession({ status: 'signedOut' });
    expect(t.engine.cancelAll).toHaveBeenCalledTimes(1);
    expect(t.alerts.clearAll).toHaveBeenCalledTimes(1);
    expect(t.setAccount).toHaveBeenLastCalledWith(null);
    expect(t.handler.release).toHaveBeenCalledTimes(1);
  });

  it('signed out at cold start also cleans up', () => {
    const t = setup();
    t.c.onSession({ status: 'restoring' });
    t.c.onSession({ status: 'signedOut' });
    expect(t.engine.cancelAll).toHaveBeenCalledTimes(1);
    expect(t.alerts.clearAll).toHaveBeenCalledTimes(1);
    expect(t.handler.release).not.toHaveBeenCalled(); // never set, so never touched
  });

  it('restoring and restorationFailed cancel nothing, even after being signed in', () => {
    const t = setup();
    t.c.onSession(signedIn('a'));
    t.c.onSession({ status: 'restoring' });
    t.c.onSession({ status: 'restorationFailed', reason: 'offline' });
    expect(t.engine.cancelAll).not.toHaveBeenCalled();
    expect(t.alerts.clearAll).not.toHaveBeenCalled();
    expect(t.setAccount).not.toHaveBeenCalledWith(null);
    // and coming back as the same account is not a change of account
    t.c.onSession(signedIn('a'));
    expect(t.engine.cancelAll).not.toHaveBeenCalled();
  });

  it('a cold start that restores the session keeps the existing reminders', () => {
    const t = setup();
    t.c.onSession({ status: 'restoring' });
    t.c.onSession(signedIn('a'));
    expect(t.engine.cancelAll).not.toHaveBeenCalled();
    expect(t.setAccount).toHaveBeenCalledWith('a');
    expect(t.handler.acquire).toHaveBeenCalledTimes(1);
  });

  it("a different account cancels the old account's reminders before it may schedule", () => {
    const t = setup();
    t.c.onSession(signedIn('a'));
    t.order.length = 0;
    t.c.onSession(signedIn('b'));
    expect(t.order.indexOf('cancelAll')).toBeGreaterThanOrEqual(0);
    expect(t.order.indexOf('cancelAll')).toBeLessThan(t.order.indexOf('account:b'));
    expect(t.alerts.clearAll).toHaveBeenCalledTimes(1);
  });

  it('flag off: no account (nothing can be scheduled), no handler, leftovers cancelled once', () => {
    const t = setup(false);
    t.c.onSession(signedIn('a'));
    t.c.onSession(signedIn('a'));
    expect(t.engine.cancelAll).toHaveBeenCalledTimes(1);
    expect(t.setAccount).not.toHaveBeenCalledWith('a');
    expect(t.handler.acquire).not.toHaveBeenCalled();
    t.c.onSession({ status: 'restoring' });
    t.c.onSession(signedIn('a'));
    expect(t.engine.cancelAll).toHaveBeenCalledTimes(1);
  });
});

describe('sign-out with the real engine', () => {
  it('works offline: it needs no account, permission or network', async () => {
    const adapter = new FakeAdapter();
    let account: string | null = 'a';
    const engine = realEngine({
      adapter,
      now: () => Date.parse('2026-06-10T14:00:00.000Z'),
      account: () => account,
      permission: async () => {
        throw new Error('offline');
      },
    });
    await adapter.schedule('pos.v1:a:plan.item_starting_soon:x', {
      title: 't',
      body: 'b',
      trigger: { kind: 'at', instant: '2026-06-11T10:00:00.000Z' },
      data: {
        v: 1,
        typeId: 'plan.item_starting_soon',
        entityId: 'x',
        instant: '2026-06-11T10:00:00.000Z',
        target: { screen: 'plan_today' },
      },
    });
    const data = new Map<string, string>([['@pos/reminders/alerts/v1/a', '[]']]);
    const storage = {
      getItem: async (k: string) => data.get(k) ?? null,
      setItem: async (k: string, v: string) => void data.set(k, v),
      removeItem: async (k: string) => void data.delete(k),
      getAllKeys: async () => [...data.keys()],
      multiRemove: async (ks: string[]) => ks.forEach((k) => data.delete(k)),
    } as unknown as KeyValue;
    const c = createSessionReminders({
      engine,
      alerts: createAlertStore(storage),
      setAccount: (a) => (account = a),
      flagOn: () => true,
      handler: { acquire: jest.fn(), release: jest.fn() },
    });
    c.onSession({ status: 'signedOut' });
    await new Promise((r) => setTimeout(r, 10));
    expect(adapter.store.size).toBe(0);
    expect(data.size).toBe(0);
  });

  it('work still in progress at sign-out cannot schedule afterwards', async () => {
    const adapter = new FakeAdapter();
    let account: string | null = 'a';
    const engine = realEngine({
      adapter,
      now: () => Date.parse('2026-06-10T14:00:00.000Z'),
      account: () => account,
    });
    const request = {
      typeId: 'plan.item_starting_soon',
      entityId: 'x',
      trigger: { kind: 'at' as const, instant: '2026-06-11T10:00:00.000Z' },
      title: 't',
      body: 'b',
      privateBody: 'p',
      target: { screen: 'plan_today' as const },
    };
    const queued = engine.upsert(request); // already queued
    const c = createSessionReminders({
      engine,
      alerts: { clearAll: async () => undefined },
      setAccount: (a) => (account = a),
      flagOn: () => true,
      handler: { acquire: jest.fn(), release: jest.fn() },
    });
    c.onSession({ status: 'signedIn', account: { accountId: 'a', onboardingRequired: false } });
    c.onSession({ status: 'signedOut' });
    const late = await engine.upsert(request); // arrives after sign-out
    await queued;
    await new Promise((r) => setTimeout(r, 10));
    expect(late).toMatchObject({ ok: false, reason: 'no_account' });
    expect(adapter.store.size).toBe(0); // the cancel-all queued behind the in-flight work removed it
  });
});
