import { reminderId, type ReminderEngine } from '@/lib/reminders';
import {
  ITEM_REMINDER_TYPE,
  alertRecordFor,
  itemReminderRequest,
  type AlertRecord,
  type ReminderItem,
} from '@/features/plan/reminders';
import { shiftDate } from '@/features/plan/calendar';
import { localDate } from '@/features/today/time';
import { morningReminderRequest } from '@/features/today/reminders';

export const SYNC_MIN_INTERVAL_MS = 15 * 60_000;
const DAYS = 7; // today and the next 6 days
const RANGE_MS = 9 * 24 * 3_600_000; // wider than the window, so out-of-window reminders are removed
const MAX_PAGES_PER_DAY = 20;
const MAX_ATTEMPTS = 3;

export type SyncPage = { items: ReminderItem[]; nextCursor: string | null };

export type SyncDeps = {
  accountId: string;
  engine: ReminderEngine;
  now: () => number;
  zone: () => string | undefined;
  /** One page of one date. Throws on any failure. Must not touch the screens' query cache. */
  readPage: (date: string, zone: string, cursor?: string) => Promise<SyncPage>;
  /** False once the account has changed or the user has signed out. */
  current: () => boolean;
  /** Bumped by every confirmed save. */
  saveGeneration: () => number;
  records: {
    ready: () => Promise<void>;
    get: (itemId: string) => AlertRecord | undefined;
    setMany: (records: AlertRecord[]) => Promise<void>;
  };
  /** When the morning reminder comes. Missing: its default. */
  morningAt?: () => Promise<{ hour: number; minute: number }>;
  /** IDs of reminders waiting on the phone, or null if they could not be read. */
  listWaitingIds: () => Promise<Set<string> | null>;
};

export type SyncOutcome =
  'synced' | 'throttled' | 'busy' | 'stale' | 'read_failed' | 'changed' | 'no_zone' | 'failed';

export type ReminderSync = { run(options?: { force?: boolean }): Promise<SyncOutcome> };

export function createReminderSync(deps: SyncDeps): ReminderSync {
  let running = false;
  let again = false;
  let lastSyncedAt: number | undefined;

  async function readAll(zone: string, today: string): Promise<ReminderItem[] | 'failed'> {
    const byId = new Map<string, ReminderItem>();
    try {
      for (let d = 0; d < DAYS; d += 1) {
        const date = d === 0 ? today : shiftDate(today, d);
        if (!date) return 'failed';
        let cursor: string | undefined;
        for (let page = 0; ; page += 1) {
          if (page >= MAX_PAGES_PER_DAY) return 'failed'; // never trust a partial read
          const result = await deps.readPage(date, zone, cursor);
          for (const item of result.items) byId.set(item.id, item);
          if (!result.nextCursor) break;
          cursor = result.nextCursor;
        }
      }
    } catch {
      return 'failed';
    }
    return [...byId.values()];
  }

  async function once(): Promise<SyncOutcome> {
    // The morning reminder does not depend on the plan reads, so it is refreshed first.
    // Putting it back also undoes the developer screen's "morning reminder in 2 minutes".
    const morning = await deps.morningAt?.();
    if (deps.current()) await deps.engine.upsert(morningReminderRequest(morning));
    const zone = deps.zone();
    if (!zone) return 'no_zone';
    let items: ReminderItem[] | undefined;
    for (let attempt = 0; attempt < MAX_ATTEMPTS && !items; attempt += 1) {
      const generation = deps.saveGeneration();
      const today = localDate(new Date(deps.now()), zone);
      const read = await readAll(zone, today);
      if (!deps.current()) return 'stale';
      if (read === 'failed') return 'read_failed'; // keep every existing reminder
      if (deps.saveGeneration() === generation) items = read;
      // else: an item was saved while we were reading; throw this result away and read again.
    }
    if (!items) return 'changed';

    await deps.records.ready();
    if (!deps.current()) return 'stale';
    const generation = deps.saveGeneration();
    const now = deps.now();
    const requests = items
      .map((item) => itemReminderRequest(item, { now, zone, record: deps.records.get(item.id) }))
      .filter((r): r is NonNullable<typeof r> => r !== null);
    const range = { from: new Date(now).toISOString(), to: new Date(now + RANGE_MS).toISOString() };
    // Nothing awaits between this check and the engine call, so a newer save is queued after us.
    if (deps.saveGeneration() !== generation || !deps.current()) return 'changed';
    const result = await deps.engine.reconcile(ITEM_REMINDER_TYPE.id, range, requests);
    if (!deps.current()) return 'stale';

    if (result.status === 'scheduled' || result.status === 'cancelled') {
      const waiting = await deps.listWaitingIds();
      if (waiting) {
        const byItem = new Map(items.map((i) => [i.id, i]));
        const kept: AlertRecord[] = [];
        for (const r of requests) {
          const item = byItem.get(r.entityId);
          const id = reminderId(deps.accountId, r.typeId, r.entityId);
          const record = item && waiting.has(id) ? alertRecordFor(item, r) : null;
          if (record) kept.push(record);
        }
        if (kept.length) await deps.records.setMany(kept);
      }
    }
    if (result.status === 'failed') return 'failed';
    // A skipped reconcile (permission off, or not known) does not count as a sync.
    if (result.status === 'scheduled' || result.status === 'cancelled') lastSyncedAt = deps.now();
    return 'synced';
  }

  return {
    async run(options) {
      const force = options?.force ?? false;
      if (!deps.current()) return 'stale';
      if (running) {
        if (force) again = true;
        return 'busy';
      }
      if (
        !force &&
        lastSyncedAt !== undefined &&
        deps.now() - lastSyncedAt < SYNC_MIN_INTERVAL_MS
      ) {
        return 'throttled';
      }
      running = true;
      let outcome: SyncOutcome = 'stale';
      try {
        do {
          again = false;
          try {
            outcome = await once();
          } catch {
            outcome = 'read_failed';
          }
        } while (again && deps.current());
      } finally {
        running = false;
      }
      return outcome;
    },
  };
}
