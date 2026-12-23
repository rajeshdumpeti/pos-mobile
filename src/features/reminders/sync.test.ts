import type { AlertRecord, ReminderItem } from '@/features/plan/reminders';
import { reminderId } from '@/lib/reminders';
import { morningReminderRequest } from '@/features/today/reminders';
import { createReminderSync, SYNC_MIN_INTERVAL_MS, type SyncDeps, type SyncPage } from './sync';
import { FakeAdapter, mockEngine, realEngine } from './testFakes';

const MIN = 60_000;
let NOW = Date.parse('2026-06-10T14:00:00.000Z'); // 10:00 in New York
const ZONE = 'America/New_York';
const ACCOUNT = 'acct1';
const iso = (ms: number) => new Date(ms).toISOString();
const item = (
  id: string,
  startMin: number | null,
  over: Partial<ReminderItem> = {},
): ReminderItem => ({
  id,
  title: 'Secret title',
  scheduled_start_at: startMin === null ? null : iso(NOW + startMin * MIN),
  completed_at: null,
  ...over,
});

function setup(over: Partial<SyncDeps> = {}, pages?: Record<string, SyncPage[]>) {
  NOW = Date.parse('2026-06-10T14:00:00.000Z');
  const engine = mockEngine();
  const book = new Map<string, AlertRecord>();
  let generation = 0;
  const readPage = jest.fn(async (date: string, _zone: string, cursor?: string) => {
    const list = pages?.[date] ?? [{ items: [], nextCursor: null }];
    return list[cursor ? Number(cursor) : 0] as SyncPage;
  });
  const deps: SyncDeps = {
    accountId: ACCOUNT,
    engine,
    now: () => NOW,
    zone: () => ZONE,
    readPage,
    current: () => true,
    saveGeneration: () => generation,
    records: {
      ready: async () => undefined,
      get: (id) => book.get(id),
      setMany: async (rs) => void rs.forEach((r) => book.set(r.itemId, r)),
    },
    listWaitingIds: async () => new Set<string>(),
    ...over,
  };
  return {
    engine,
    book,
    readPage,
    deps,
    bump: () => (generation += 1),
    sync: createReminderSync(deps),
  };
}

describe('reminder sync', () => {
  it('reads today and the next 6 days, one date at a time, following every cursor', async () => {
    const { sync, readPage, engine } = setup(
      {},
      {
        '2026-06-10': [
          { items: [item('a', 60)], nextCursor: '1' },
          { items: [item('b', 120)], nextCursor: '2' },
          { items: [item('c', 180)], nextCursor: null },
        ],
      },
    );
    expect(await sync.run({ force: true })).toBe('synced');
    const dates = readPage.mock.calls.map((c) => c[0]);
    expect(dates).toEqual([
      '2026-06-10',
      '2026-06-10',
      '2026-06-10',
      '2026-06-11',
      '2026-06-12',
      '2026-06-13',
      '2026-06-14',
      '2026-06-15',
      '2026-06-16',
    ]);
    expect(readPage.mock.calls.slice(0, 3).map((c) => c[2])).toEqual([undefined, '1', '2']);
    const [typeId, , requests] = engine.reconcile.mock.calls[0];
    expect(typeId).toBe('plan.item_starting_soon');
    expect(requests.map((r: { entityId: string }) => r.entityId)).toEqual(['a', 'b', 'c']);
  });

  it('keeps every existing reminder when any page fails', async () => {
    const { sync, engine, readPage } = setup();
    readPage.mockRejectedValueOnce(new Error('x'));
    expect(await sync.run({ force: true })).toBe('read_failed');
    expect(engine.reconcile).not.toHaveBeenCalled();
    expect(engine.cancel).not.toHaveBeenCalled();
    expect(engine.cancelAll).not.toHaveBeenCalled();
  });

  it('keeps everything when the third page of a day fails, or the phone is offline', async () => {
    const { sync, engine, readPage } = setup();
    readPage
      .mockResolvedValueOnce({ items: [item('a', 60)], nextCursor: '1' })
      .mockResolvedValueOnce({ items: [], nextCursor: '2' })
      .mockRejectedValueOnce(new Error('offline'));
    expect(await sync.run({ force: true })).toBe('read_failed');
    expect(engine.reconcile).not.toHaveBeenCalled();
  });

  it('throws away a read when an item was saved while reading, and reads again', async () => {
    const h = setup();
    let first = true;
    h.readPage.mockImplementation(async () => {
      if (first) {
        first = false;
        h.bump(); // a save confirmed during the read
      }
      return { items: [], nextCursor: null };
    });
    expect(await h.sync.run({ force: true })).toBe('synced');
    expect(h.readPage.mock.calls.length).toBe(14); // 7 dates, twice
    expect(h.engine.reconcile).toHaveBeenCalledTimes(1);
  });

  it('gives up without touching reminders if saves keep landing', async () => {
    const h = setup();
    h.readPage.mockImplementation(async () => {
      h.bump();
      return { items: [], nextCursor: null };
    });
    expect(await h.sync.run({ force: true })).toBe('changed');
    expect(h.engine.reconcile).not.toHaveBeenCalled();
  });

  it('is limited to once every 15 minutes unless forced', async () => {
    const h = setup();
    expect(await h.sync.run()).toBe('synced');
    NOW += SYNC_MIN_INTERVAL_MS - 1;
    expect(await h.sync.run()).toBe('throttled');
    expect(h.engine.reconcile).toHaveBeenCalledTimes(1);
    NOW += 1;
    expect(await h.sync.run()).toBe('synced');
    expect(await h.sync.run({ force: true })).toBe('synced'); // forced: sign-in, permission allowed
    expect(h.engine.reconcile).toHaveBeenCalledTimes(3);
  });

  it('upserts the morning reminder on each sync, even when the reads fail', async () => {
    const h = setup();
    await h.sync.run({ force: true });
    h.readPage.mockRejectedValue(new Error('x'));
    await h.sync.run({ force: true });
    const morning = h.engine.upsert.mock.calls.filter((c) => c[0].typeId === 'today.plan_your_day');
    expect(morning).toHaveLength(2);
    expect(morning[0][0].trigger).toEqual({ kind: 'daily', hour: 8, minute: 0 });
  });

  it('runs one at a time and repeats once if a forced run was asked for meanwhile', async () => {
    const h = setup();
    let release!: () => void;
    h.readPage.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve({ items: [], nextCursor: null }))),
    );
    const first = h.sync.run({ force: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(await h.sync.run({ force: true })).toBe('busy');
    release();
    await first;
    expect(h.engine.reconcile).toHaveBeenCalledTimes(2);
  });

  it('does nothing for an account that is no longer current', async () => {
    const h = setup({ current: () => false });
    expect(await h.sync.run({ force: true })).toBe('stale');
    expect(h.readPage).not.toHaveBeenCalled();
    expect(h.engine.upsert).not.toHaveBeenCalled();
  });

  it('stops without scheduling if the account changes during the reads', async () => {
    let alive = true;
    const h = setup({ current: () => alive });
    h.readPage.mockImplementation(async () => {
      alive = false;
      return { items: [], nextCursor: null };
    });
    expect(await h.sync.run({ force: true })).toBe('stale');
    expect(h.engine.reconcile).not.toHaveBeenCalled();
  });

  it('remembers alerts only for reminders that are really waiting, with no titles', async () => {
    const a = item('a', 60);
    const b = item('b', 90);
    const h = setup(
      {
        listWaitingIds: async () => new Set([reminderId(ACCOUNT, 'plan.item_starting_soon', 'a')]),
      },
      { '2026-06-10': [{ items: [a, b], nextCursor: null }] },
    );
    await h.sync.run({ force: true });
    expect([...h.book.keys()]).toEqual(['a']);
    expect(JSON.stringify([...h.book.values()])).not.toContain('Secret');
  });

  it('does not ask for items that already had their alert', async () => {
    const a = item('a', 10);
    const h = setup({}, { '2026-06-10': [{ items: [a], nextCursor: null }] });
    h.book.set('a', { itemId: 'a', start: a.scheduled_start_at!, alertAt: iso(NOW - 5 * MIN) });
    await h.sync.run({ force: true });
    expect(h.engine.reconcile.mock.calls[0][2]).toEqual([]);
  });
});

describe('reminder sync with the real engine', () => {
  it('keeps a waiting "starts now" reminder that is still valid', async () => {
    NOW = Date.parse('2026-06-10T14:00:00.000Z');
    const adapter = new FakeAdapter();
    const engine = realEngine({ adapter, now: () => NOW, account: () => ACCOUNT });
    const a = item('a', 10); // saved with less than 15 minutes to go
    const book = new Map<string, AlertRecord>();
    const base: SyncDeps = {
      accountId: ACCOUNT,
      engine,
      now: () => NOW,
      zone: () => ZONE,
      readPage: async (date) => ({ items: date === '2026-06-10' ? [a] : [], nextCursor: null }),
      current: () => true,
      saveGeneration: () => 0,
      records: {
        ready: async () => undefined,
        get: (id) => book.get(id),
        setMany: async (rs) => void rs.forEach((r) => book.set(r.itemId, r)),
      },
      listWaitingIds: async () =>
        new Set((await adapter.listPending()).ok ? [...adapter.store.keys()] : []),
    };
    const sync = createReminderSync(base);
    await sync.run({ force: true });
    const id = reminderId(ACCOUNT, 'plan.item_starting_soon', 'a');
    expect(adapter.store.get(id)?.body).toBe('"Secret title" starts now.');
    NOW += 3 * MIN;
    await sync.run({ force: true });
    expect(adapter.store.get(id)?.body).toBe('"Secret title" starts now.');
    expect(adapter.store.get(id)?.data.instant).toBe(a.scheduled_start_at);
    // The server no longer has it: it goes.
    base.readPage = async () => ({ items: [], nextCursor: null });
    await createReminderSync(base).run({ force: true });
    expect(adapter.store.has(id)).toBe(false);
  });

  it('puts the morning reminder back to 8:00 after the developer screen moved it', async () => {
    const adapter = new FakeAdapter();
    const engine = realEngine({ adapter, now: () => NOW, account: () => ACCOUNT });
    const morningId = reminderId(ACCOUNT, 'today.plan_your_day', 'daily');
    await engine.upsert(morningReminderRequest({ hour: 14, minute: 2 }));
    expect(adapter.store.get(morningId)?.trigger).toEqual({ kind: 'daily', hour: 14, minute: 2 });
    const sync = createReminderSync({
      accountId: ACCOUNT,
      engine,
      now: () => NOW,
      zone: () => ZONE,
      readPage: async () => ({ items: [], nextCursor: null }),
      current: () => true,
      saveGeneration: () => 0,
      records: {
        ready: async () => undefined,
        get: () => undefined,
        setMany: async () => undefined,
      },
      listWaitingIds: async () => new Set(),
    });
    await sync.run({ force: true });
    expect(adapter.store.get(morningId)?.trigger).toEqual({ kind: 'daily', hour: 8, minute: 0 });
  });
});
