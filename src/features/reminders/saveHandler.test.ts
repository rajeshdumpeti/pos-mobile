import type { SavedItemEvent } from '@/features/today/savedItems';
import type { PlanItem } from '@/features/today/types';
import type { AlertRecord } from '@/features/plan/reminders';
import type { ReminderEngine } from '@/lib/reminders';
import { createSaveHandler } from './saveHandler';
import { FakeAdapter, mockEngine, realEngine } from './testFakes';

const NOW = Date.parse('2026-06-10T14:00:00.000Z');
const MIN = 60_000;
const ZONE = 'America/New_York';
const iso = (ms: number) => new Date(ms).toISOString();
const item = (startMin: number | null, over: Partial<PlanItem> = {}): PlanItem => ({
  id: '0b5c8c0e-6a3b-4c7e-9c53-1f1b4f1f2a10',
  title: 'Dentist',
  scheduled_for_date: '2026-06-10',
  timezone: ZONE,
  scheduled_start_at: startMin === null ? null : iso(NOW + startMin * MIN),
  scheduled_end_at: null,
  is_priority: false,
  completed_at: null,
  created_at: iso(NOW),
  updated_at: iso(NOW),
  version: 1,
  ...over,
});
const ev = (kind: SavedItemEvent['kind'], i: PlanItem): SavedItemEvent => ({ kind, item: i });

function setup(over: { current?: () => boolean; engine?: ReminderEngine } = {}) {
  const engine = (over.engine ?? mockEngine()) as ReturnType<typeof mockEngine>;
  const book = new Map<string, AlertRecord>();
  const noteSave = jest.fn();
  const onFutureStartSaved = jest.fn();
  const handle = createSaveHandler({
    engine,
    now: () => NOW,
    zone: () => ZONE,
    current: over.current ?? (() => true),
    noteSave,
    records: {
      ready: async () => undefined,
      get: (id) => book.get(id),
      set: async (r) => void book.set(r.itemId, r),
    },
    onFutureStartSaved,
  });
  return { engine, book, noteSave, onFutureStartSaved, handle };
}

describe('save handler', () => {
  it('cancels the reminder of a deleted item and never asks for permission', async () => {
    const { engine, handle, onFutureStartSaved } = setup();
    const i = item(60);
    await handle(ev('remove', i));
    expect(engine.cancel).toHaveBeenCalledWith('plan.item_starting_soon', i.id);
    expect(engine.upsert).not.toHaveBeenCalled();
    expect(onFutureStartSaved).not.toHaveBeenCalled();
  });

  it('schedules the reminder after a confirmed create and remembers the alert', async () => {
    const { engine, book, handle, onFutureStartSaved, noteSave } = setup();
    const i = item(60);
    await handle(ev('create', i));
    expect(noteSave).toHaveBeenCalledTimes(1);
    expect(engine.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        typeId: 'plan.item_starting_soon',
        entityId: i.id,
        body: '"Dentist" starts in 15 minutes.',
      }),
    );
    expect(book.get(i.id)).toEqual({
      itemId: i.id,
      start: i.scheduled_start_at,
      alertAt: iso(NOW + 45 * MIN),
    });
    expect(Object.values(book.get(i.id)!).join()).not.toContain('Dentist');
    expect(onFutureStartSaved).toHaveBeenCalledTimes(1);
  });

  it('replaces the reminder after an update (new start)', async () => {
    const { engine, handle } = setup();
    await handle(ev('update', item(90)));
    expect(engine.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ trigger: { kind: 'at', instant: iso(NOW + 75 * MIN) } }),
    );
  });

  it('cancels after complete, and does not ask for permission', async () => {
    const { engine, handle, onFutureStartSaved } = setup();
    const i = item(60, { completed_at: iso(NOW) });
    await handle(ev('complete', i));
    expect(engine.cancel).toHaveBeenCalledWith('plan.item_starting_soon', i.id);
    expect(engine.upsert).not.toHaveBeenCalled();
    expect(onFutureStartSaved).not.toHaveBeenCalled();
  });

  it('cancels when the start time is removed or already past', async () => {
    const { engine, handle, onFutureStartSaved } = setup();
    await handle(ev('update', item(null)));
    await handle(ev('update', item(-10)));
    expect(engine.cancel).toHaveBeenCalledTimes(2);
    expect(onFutureStartSaved).not.toHaveBeenCalled();
  });

  it('short notice: alerts at the start time, "starts now"', async () => {
    const { engine, handle } = setup();
    await handle(ev('create', item(8)));
    expect(engine.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        body: '"Dentist" starts now.',
        privateBody: 'An item in your plan starts now.',
        trigger: { kind: 'at', instant: iso(NOW + 8 * MIN) },
      }),
    );
  });

  it('a title-only edit after the alert does not alert again', async () => {
    const { engine, book, handle } = setup();
    const i = item(10);
    book.set(i.id, { itemId: i.id, start: i.scheduled_start_at!, alertAt: iso(NOW - MIN) });
    await handle(ev('update', { ...i, title: 'Renamed' }));
    expect(engine.upsert).not.toHaveBeenCalled();
  });

  it('ignores a save that arrives after sign-out or an account change', async () => {
    const { engine, handle, onFutureStartSaved } = setup({ current: () => false });
    await handle(ev('create', item(60)));
    expect(engine.upsert).not.toHaveBeenCalled();
    expect(engine.cancel).not.toHaveBeenCalled();
    expect(onFutureStartSaved).not.toHaveBeenCalled();
  });

  it('stops if sign-out happens while the reminder is being prepared', async () => {
    let alive = true;
    const { engine, handle } = setup({ current: () => alive });
    const pending = handle(ev('create', item(60)));
    alive = false;
    await pending;
    expect(engine.upsert).not.toHaveBeenCalled();
  });

  it('never throws when the engine fails', async () => {
    const engine = mockEngine();
    engine.upsert.mockRejectedValue(new Error('boom'));
    const { handle } = setup({ engine });
    await expect(handle(ev('create', item(60)))).resolves.toBeUndefined();
  });

  it('with the real engine: permission off schedules nothing', async () => {
    const adapter = new FakeAdapter();
    const engine = realEngine({
      adapter,
      now: () => NOW,
      account: () => 'acct1',
      permission: async () => false,
    });
    const { handle } = setup({ engine });
    await handle(ev('create', item(60)));
    expect(adapter.store.size).toBe(0);
  });
});
