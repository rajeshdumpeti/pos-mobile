import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AlertRecord } from '@/features/plan/reminders';

/**
 * Two small on-device records. Neither holds a title or any personal text.
 *  - alerts: item ID, start time and alert time, per account, so an item alerts once per start.
 *  - prompt: a yes/no per account, "the permission screen was shown by itself once".
 */
export type KeyValue = Pick<
  typeof AsyncStorage,
  'getItem' | 'setItem' | 'removeItem' | 'getAllKeys' | 'multiRemove'
>;

const ALERT_PREFIX = '@pos/reminders/alerts/v1/';
const PROMPT_PREFIX = '@pos/reminders/prompt/v1/';

export type AlertStore = {
  load(account: string): Promise<Map<string, AlertRecord>>;
  /** Replaces one account's records. Entries whose start has passed are dropped. */
  save(account: string, records: Iterable<AlertRecord>): Promise<void>;
  /** Every account. Works offline. */
  clearAll(): Promise<void>;
};

function valid(r: unknown): r is AlertRecord {
  const x = r as Partial<AlertRecord> | null;
  return (
    !!x &&
    typeof x.itemId === 'string' &&
    typeof x.start === 'string' &&
    typeof x.alertAt === 'string' &&
    Number.isFinite(Date.parse(x.start)) &&
    Number.isFinite(Date.parse(x.alertAt))
  );
}

export function createAlertStore(
  storage: KeyValue = AsyncStorage,
  now: () => number = Date.now,
): AlertStore {
  // One write at a time, so two quick saves cannot overwrite each other.
  let tail: Promise<unknown> = Promise.resolve();
  const serial = <T>(run: () => Promise<T>): Promise<T> => {
    const next = tail.then(run, run);
    tail = next.catch(() => undefined);
    return next;
  };
  return {
    load: (account) =>
      serial(async () => {
        const map = new Map<string, AlertRecord>();
        try {
          const raw = await storage.getItem(ALERT_PREFIX + account);
          const list: unknown = raw ? JSON.parse(raw) : [];
          if (Array.isArray(list)) {
            for (const r of list) {
              if (valid(r) && Date.parse(r.start) > now()) map.set(r.itemId, r);
            }
          }
        } catch {
          /* unreadable record = no record */
        }
        return map;
      }),
    save: (account, records) =>
      serial(async () => {
        const keep = [...records].filter((r) => valid(r) && Date.parse(r.start) > now());
        try {
          if (keep.length === 0) await storage.removeItem(ALERT_PREFIX + account);
          else await storage.setItem(ALERT_PREFIX + account, JSON.stringify(keep));
        } catch {
          /* best effort */
        }
      }),
    clearAll: () =>
      serial(async () => {
        try {
          const keys = (await storage.getAllKeys()).filter((k) => k.startsWith(ALERT_PREFIX));
          if (keys.length) await storage.multiRemove(keys);
        } catch {
          /* best effort */
        }
      }),
  };
}

export type PromptStore = {
  wasShown(account: string): Promise<boolean>;
  markShown(account: string): Promise<void>;
};

export function createPromptStore(storage: KeyValue = AsyncStorage): PromptStore {
  return {
    async wasShown(account) {
      try {
        return (await storage.getItem(PROMPT_PREFIX + account)) === 'true';
      } catch {
        // If we cannot tell, do not interrupt the user.
        return true;
      }
    },
    async markShown(account) {
      try {
        await storage.setItem(PROMPT_PREFIX + account, 'true');
      } catch {
        /* best effort */
      }
    },
  };
}

export const alertStore = createAlertStore();
export const promptStore = createPromptStore();

/**
 * One account's alert records, held in memory and written through. A save and a sync can both
 * touch it; because every change writes the whole snapshot, the last write is always complete.
 */
export type AlertBook = {
  ready(): Promise<void>;
  get(itemId: string): AlertRecord | undefined;
  set(record: AlertRecord): Promise<void>;
  setMany(records: AlertRecord[]): Promise<void>;
};

export function createAlertBook(store: AlertStore, account: string): AlertBook {
  const map = new Map<string, AlertRecord>();
  const loaded = store.load(account).then((m) => {
    for (const [k, v] of m) if (!map.has(k)) map.set(k, v);
  });
  return {
    ready: () => loaded.catch(() => undefined),
    get: (id) => map.get(id),
    async set(record) {
      await loaded.catch(() => undefined);
      map.set(record.itemId, record);
      await store.save(account, map.values());
    },
    async setMany(records) {
      await loaded.catch(() => undefined);
      for (const r of records) map.set(r.itemId, r);
      await store.save(account, map.values());
    },
  };
}
