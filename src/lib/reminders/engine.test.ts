import {
  createDefaultSettingsReader,
  createReminderEngine,
  reminderId,
  type ReminderEngineDeps,
} from './engine';
import type {
  AdapterListResult,
  AdapterResult,
  DeliveryAdapter,
  DeliveryRequest,
  PendingReminder,
  ReminderRequest,
  ReminderType,
} from './types';

const NOW = Date.parse('2026-06-01T12:00:00.000Z');
const ACCOUNT = 'acct1';
const type: ReminderType = {
  id: 'task',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Task',
};
const other: ReminderType = { ...type, id: 'other' };
const posType: ReminderType = { ...type, id: 'posy', timing: 'pos' };
const pushType: ReminderType = { ...type, id: 'pushy', route: 'push' };

class FakeAdapter implements DeliveryAdapter {
  store = new Map<string, DeliveryRequest>();
  calls: string[] = [];
  failIds = new Set<string>();
  listFails = false;
  throwOn: string | null = null;
  async schedule(id: string, request: DeliveryRequest): Promise<AdapterResult> {
    this.calls.push(`schedule:${id}`);
    if (this.throwOn === id) throw new Error('boom');
    if (this.failIds.has(id)) return { ok: false };
    this.store.set(id, request);
    return { ok: true };
  }
  async cancel(id: string): Promise<AdapterResult> {
    this.calls.push(`cancel:${id}`);
    if (this.failIds.has(id)) return { ok: false };
    this.store.delete(id);
    return { ok: true };
  }
  async listPending(): Promise<AdapterListResult> {
    if (this.listFails) return { ok: false };
    const items: PendingReminder[] = [...this.store].map(([id, r]) => ({
      id,
      kind: r.data.instant === null ? 'daily' : 'at',
      instant: r.data.instant,
      typeId: r.data.typeId,
      entityId: r.data.entityId,
    }));
    return { ok: true, items };
  }
}

const iso = (ms: number) => new Date(ms).toISOString();
const req = (
  entityId: string,
  minutes = 30,
  typeId = 'task',
  extra: Partial<ReminderRequest> = {},
): ReminderRequest => ({
  typeId,
  entityId,
  trigger: { kind: 'at', instant: iso(NOW + minutes * 60_000) },
  title: 'SECRET TITLE',
  body: 'SECRET BODY',
  privateBody: 'You have a reminder.',
  target: { screen: 'plan_item', itemId: entityId },
  ...extra,
});

function setup(over: Partial<ReminderEngineDeps> = {}) {
  const local = new FakeAdapter();
  const push = new FakeAdapter();
  let account: string | null = ACCOUNT;
  const engine = createReminderEngine({
    types: [type, other, pushType, posType],
    getAccountId: () => account,
    now: () => NOW,
    adapters: { local },
    checkPermission: async () => true,
    settings: createDefaultSettingsReader(),
    ...over,
  });
  return { engine, local, push, setAccount: (a: string | null) => (account = a) };
}

const id = (entity: string, t = 'task', a = ACCOUNT) => reminderId(a, t, entity);

describe('reminder engine', () => {
  it('builds IDs as pos.v1:<account>:<type>:<entity>', () => {
    expect(id('e1')).toBe('pos.v1:acct1:task:e1');
  });

  it('schedules and replaces under the same ID', async () => {
    const { engine, local } = setup();
    expect((await engine.upsert(req('e1', 10))).status).toBe('scheduled');
    expect((await engine.upsert(req('e1', 20))).status).toBe('scheduled');
    expect(local.store.size).toBe(1);
    expect(local.store.get(id('e1'))?.data.instant).toBe(iso(NOW + 20 * 60_000));
  });

  it('rejects an unregistered type and bad input', async () => {
    const { engine, local } = setup();
    expect(await engine.upsert(req('e1', 10, 'nope'))).toMatchObject({
      status: 'rejected',
      reason: 'unknown_type',
    });
    expect(await engine.upsert(req('bad:id', 10))).toMatchObject({ reason: 'invalid_input' });
    expect(
      await engine.upsert(
        req('e1', 10, 'task', { trigger: { kind: 'daily', hour: 25, minute: 0 } }),
      ),
    ).toMatchObject({
      reason: 'invalid_input',
    });
    expect(
      await engine.upsert(req('e1', 10, 'task', { target: { screen: 'https://x' } as never })),
    ).toMatchObject({
      reason: 'invalid_input',
    });
    expect(local.store.size).toBe(0);
  });

  it('rejects when nobody is signed in', async () => {
    const { engine, setAccount } = setup();
    setAccount(null);
    expect(await engine.upsert(req('e1'))).toMatchObject({ reason: 'no_account' });
  });

  it('time in the past schedules nothing and cancels the waiting one', async () => {
    const { engine, local } = setup();
    await engine.upsert(req('e1', 10));
    const r = await engine.upsert(req('e1', -5));
    expect(r).toMatchObject({ status: 'skipped', reason: 'in_past' });
    expect(local.store.size).toBe(0);
  });

  it('type off cancels the waiting one and schedules nothing', async () => {
    let enabled = true;
    const { engine, local } = setup({
      settings: { isTypeEnabled: () => enabled, hideTitles: () => false },
    });
    await engine.upsert(req('e1', 10));
    enabled = false;
    expect(await engine.upsert(req('e1', 20))).toMatchObject({ reason: 'type_off' });
    expect(local.store.size).toBe(0);
  });

  it('permission off cancels; failed permission check cancels nothing and schedules nothing', async () => {
    let mode: 'on' | 'off' | 'fail' = 'on';
    const { engine, local } = setup({
      checkPermission: async () => {
        if (mode === 'fail') throw new Error('x');
        return mode === 'on';
      },
    });
    await engine.upsert(req('e1', 10));
    mode = 'fail';
    expect(await engine.upsert(req('e1', 20))).toMatchObject({ reason: 'permission_unknown' });
    expect(local.store.get(id('e1'))?.data.instant).toBe(iso(NOW + 10 * 60_000)); // untouched
    expect(await engine.upsert(req('e2', 20))).toMatchObject({ reason: 'permission_unknown' });
    expect(local.store.size).toBe(1);
    mode = 'off';
    expect(await engine.upsert(req('e1', 20))).toMatchObject({ reason: 'permission_off' });
    expect(local.store.size).toBe(0);
  });

  it('push route reports not available', async () => {
    const { engine } = setup();
    expect(await engine.upsert(req('e1', 10, 'pushy'))).toMatchObject({
      status: 'skipped',
      reason: 'not_available',
    });
    expect(await engine.cancel('pushy', 'e1')).toMatchObject({ reason: 'not_available' });
  });

  it('refuses POS-timed types in upsert and reconcile and leaves waiting reminders alone', async () => {
    const { engine, local } = setup();
    const waiting = reminderId(ACCOUNT, 'posy', 'w');
    const at = iso(NOW + 600_000);
    await local.schedule(waiting, {
      title: 't',
      body: 'b',
      trigger: { kind: 'at', instant: at },
      data: { v: 1, typeId: 'posy', entityId: 'w', instant: at, target: { screen: 'plan_today' } },
    });
    local.calls.length = 0;
    const range = { from: iso(NOW), to: iso(NOW + 3_600_000) };
    const refused = { ok: false, status: 'skipped', reason: 'pos_timing_not_ready' };
    expect(await engine.upsert(req('e1', 10, 'posy'))).toMatchObject(refused);
    expect(await engine.reconcile('posy', range, [req('e1', 10, 'posy')])).toMatchObject(refused);
    expect(await engine.reconcile('posy', range, [])).toMatchObject(refused);
    expect(local.calls).toEqual([]);
    expect(local.store.has(waiting)).toBe(true);
    expect(local.store.size).toBe(1);
  });

  it('hidden titles use privateBody and a generic title', async () => {
    const { engine, local } = setup({
      settings: { isTypeEnabled: () => true, hideTitles: () => true },
    });
    await engine.upsert(req('e1', 10));
    const sent = local.store.get(id('e1')) as DeliveryRequest;
    expect(sent.body).toBe('You have a reminder.');
    expect(JSON.stringify(sent)).not.toContain('SECRET');
  });

  it('visible titles are sent in the text only, never in data', async () => {
    const { engine, local } = setup();
    await engine.upsert(req('e1', 10));
    const sent = local.store.get(id('e1')) as DeliveryRequest;
    expect(sent.title).toBe('SECRET TITLE');
    expect(Object.keys(sent.data).sort()).toEqual(['entityId', 'instant', 'target', 'typeId', 'v']);
    expect(JSON.stringify(sent.data)).not.toContain('SECRET');
  });

  it('daily reminders are scheduled with local hour and minute and not counted in the limit', async () => {
    const { engine, local } = setup();
    const daily = req('d1', 0, 'task', { trigger: { kind: 'daily', hour: 8, minute: 30 } });
    expect((await engine.upsert(daily)).status).toBe('scheduled');
    expect(local.store.get(id('d1'))?.trigger).toEqual({ kind: 'daily', hour: 8, minute: 30 });
    expect(local.store.get(id('d1'))?.data.instant).toBeNull();
    for (let i = 0; i < 50; i += 1) await engine.upsert(req(`e${i}`, 10 + i));
    expect(local.store.size).toBe(51);
  });

  it('keeps at most 50 waiting reminders, soonest first', async () => {
    const { engine, local } = setup();
    for (let i = 0; i < 50; i += 1) await engine.upsert(req(`e${i}`, 100 + i));
    // later than all 50: refused
    expect(await engine.upsert(req('late', 500))).toMatchObject({
      status: 'skipped',
      reason: 'over_limit',
    });
    expect(local.store.has(id('late'))).toBe(false);
    // sooner than all: accepted, the farthest one is dropped
    expect((await engine.upsert(req('soon', 5))).status).toBe('scheduled');
    expect(local.store.size).toBe(50);
    expect(local.store.has(id('soon'))).toBe(true);
    expect(local.store.has(id('e49'))).toBe(false);
  });

  it('replacing an existing reminder at the limit does not drop another', async () => {
    const { engine, local } = setup();
    for (let i = 0; i < 50; i += 1) await engine.upsert(req(`e${i}`, 100 + i));
    await engine.upsert(req('e10', 105));
    expect(local.store.size).toBe(50);
  });

  it('runs operations in call order', async () => {
    const { engine, local } = setup();
    await Promise.all([
      engine.upsert(req('a', 10)),
      engine.cancel('task', 'a'),
      engine.upsert(req('b', 10)),
    ]);
    expect(
      local.calls.filter((c) => c.endsWith(':' + id('a')) || c.endsWith(':' + id('b'))),
    ).toEqual([`schedule:${id('a')}`, `cancel:${id('a')}`, `schedule:${id('b')}`]);
    expect(local.store.has(id('a'))).toBe(false);
    expect(local.store.has(id('b'))).toBe(true);
  });

  it('one failed or throwing operation does not block the next, and never throws', async () => {
    const { engine, local } = setup();
    local.throwOn = id('a');
    local.failIds.add(id('b'));
    const [a, b, c] = await Promise.all([
      engine.upsert(req('a')),
      engine.upsert(req('b')),
      engine.upsert(req('c')),
    ]);
    expect(a).toMatchObject({ ok: false, reason: 'adapter_failed' });
    expect(b).toMatchObject({ ok: false, reason: 'adapter_failed' });
    expect(c.status).toBe('scheduled');
  });

  it('survives a throwing settings reader', async () => {
    const { engine } = setup({
      settings: {
        isTypeEnabled: () => {
          throw new Error('x');
        },
        hideTitles: () => false,
      },
    });
    expect(await engine.upsert(req('e1'))).toMatchObject({ reason: 'type_off' });
  });

  it('fails safely if the list cannot be read', async () => {
    const { engine, local } = setup();
    local.listFails = true;
    expect(await engine.upsert(req('e1'))).toMatchObject({ status: 'failed' });
    expect(local.store.size).toBe(0);
  });

  describe('cancel', () => {
    it('removes only that reminder for the current account', async () => {
      const { engine, local, setAccount } = setup();
      await engine.upsert(req('e1'));
      setAccount('acct2');
      await engine.upsert(req('e1'));
      expect((await engine.cancel('task', 'e1')).status).toBe('cancelled');
      expect(local.store.has(id('e1', 'task', 'acct2'))).toBe(false);
      expect(local.store.has(id('e1'))).toBe(true);
    });
  });

  describe('reconcile', () => {
    const range = { from: iso(NOW), to: iso(NOW + 24 * 3_600_000) };

    it('adds, replaces and removes inside the range', async () => {
      const { engine, local } = setup();
      await engine.upsert(req('keep', 10));
      await engine.upsert(req('drop', 20));
      const r = await engine.reconcile('task', range, [req('keep', 15), req('new', 30)]);
      expect(r.status).toBe('scheduled');
      expect([...local.store.keys()].sort()).toEqual([id('keep'), id('new')].sort());
      expect(local.store.get(id('keep'))?.data.instant).toBe(iso(NOW + 15 * 60_000));
    });

    it('does not touch other types, other dates or other accounts', async () => {
      const { engine, local, setAccount } = setup();
      await engine.upsert(req('o1', 10, 'other'));
      await engine.upsert(req('later', 60 * 30)); // beyond range
      setAccount('acct2');
      await engine.upsert(req('mine2', 10));
      setAccount(ACCOUNT);
      await engine.upsert(req('inrange', 10));
      await engine.reconcile('task', range, []);
      expect(local.store.has(id('inrange'))).toBe(false);
      expect(local.store.has(id('o1', 'other'))).toBe(true);
      expect(local.store.has(id('later'))).toBe(true);
      expect(local.store.has(id('mine2', 'task', 'acct2'))).toBe(true);
    });

    it('ignores requested items outside the range or in the past', async () => {
      const { engine, local } = setup();
      const r = await engine.reconcile('task', range, [
        req('far', 60 * 40),
        req('old', -5),
        req('ok', 5),
      ]);
      expect(r.counts).toMatchObject({ scheduled: 1, skipped: 2 });
      expect([...local.store.keys()]).toEqual([id('ok')]);
    });

    it('type off or permission off removes what is waiting in range', async () => {
      let off = false;
      const { engine, local } = setup({ checkPermission: async () => !off });
      await engine.upsert(req('a', 10));
      off = true;
      await engine.reconcile('task', range, [req('a', 10)]);
      expect(local.store.size).toBe(0);
    });

    it('a failed permission check leaves everything as it was', async () => {
      let fail = false;
      const { engine, local } = setup({
        checkPermission: async () => {
          if (fail) throw new Error('x');
          return true;
        },
      });
      await engine.upsert(req('a', 10));
      fail = true;
      expect(await engine.reconcile('task', range, [])).toMatchObject({
        reason: 'permission_unknown',
      });
      expect(local.store.has(id('a'))).toBe(true);
    });

    it('does nothing when the list cannot be read', async () => {
      const { engine, local } = setup();
      await engine.upsert(req('a', 10));
      local.listFails = true;
      expect((await engine.reconcile('task', range, [])).status).toBe('failed');
      expect(local.store.has(id('a'))).toBe(true);
    });

    it('rejects bad ranges, unknown types and mixed types', async () => {
      const { engine } = setup();
      expect(await engine.reconcile('task', { from: range.to, to: range.from }, [])).toMatchObject({
        reason: 'invalid_input',
      });
      expect(await engine.reconcile('nope', range, [])).toMatchObject({ reason: 'unknown_type' });
      expect(await engine.reconcile('task', range, [req('a', 5, 'other')])).toMatchObject({
        reason: 'invalid_input',
      });
    });

    it('respects the 50 limit across the phone', async () => {
      const { engine, local } = setup();
      const many = Array.from({ length: 60 }, (_, i) => req(`m${i}`, 10 + i));
      const r = await engine.reconcile('task', range, many);
      expect(local.store.size).toBe(50);
      expect(r.counts).toMatchObject({ scheduled: 50, skipped: 10 });
      expect(local.store.has(id('m0'))).toBe(true);
      expect(local.store.has(id('m59'))).toBe(false);
    });

    it('one failed cancel does not stop the rest', async () => {
      const { engine, local } = setup();
      await engine.upsert(req('a', 10));
      await engine.upsert(req('b', 11));
      local.failIds.add(id('a'));
      const r = await engine.reconcile('task', range, []);
      expect(r.status).toBe('failed');
      expect(local.store.has(id('b'))).toBe(false);
    });
  });

  describe('cancelAll', () => {
    it('removes every pos.v1: ID for any account and nothing else', async () => {
      const { engine, local, setAccount } = setup();
      await engine.upsert(req('a', 10));
      setAccount('acct2');
      await engine.upsert(req('b', 10, 'other'));
      // a foreign (non-POS) reminder sitting in the same queue
      local.store.set('someone-else:1', {
        title: 't',
        body: 'b',
        trigger: { kind: 'at', instant: iso(NOW + 1000) },
        data: {
          v: 1,
          typeId: 'x',
          entityId: 'y',
          instant: iso(NOW + 1000),
          target: { screen: 'plan_today' },
        },
      });
      const r = await engine.cancelAll();
      expect(r).toMatchObject({ status: 'cancelled', counts: { cancelled: 2 } });
      expect([...local.store.keys()]).toEqual(['someone-else:1']);
      expect(local.calls).not.toContain('cancel:someone-else:1');
    });

    it('works with no account, no permission and no settings', async () => {
      const { engine, local, setAccount } = setup({
        checkPermission: async () => {
          throw new Error('offline');
        },
        settings: {
          isTypeEnabled: () => {
            throw new Error('x');
          },
          hideTitles: () => true,
        },
      });
      await local.schedule(id('a'), {
        title: 't',
        body: 'b',
        trigger: { kind: 'at', instant: iso(NOW + 1000) },
        data: {
          v: 1,
          typeId: 'task',
          entityId: 'a',
          instant: iso(NOW + 1000),
          target: { screen: 'plan_today' },
        },
      });
      setAccount(null);
      expect((await engine.cancelAll()).status).toBe('cancelled');
      expect(local.store.size).toBe(0);
    });

    it('keeps going when one cancel fails', async () => {
      const { engine, local } = setup();
      await engine.upsert(req('a', 10));
      await engine.upsert(req('b', 11));
      local.failIds.add(id('a'));
      expect((await engine.cancelAll()).status).toBe('failed');
      expect(local.store.has(id('b'))).toBe(false);
    });
  });
});
