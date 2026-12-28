import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReminderChoice } from '../logic/dayReminder';

/** The training reminder: on or off, a time, and whether it names the workout. No other content. */
type Entry = ReminderChoice & { ready: boolean };
const PREFIX = '@pos/workout/reminder/v1/';
const start: Entry = { on: false, time: '17:30', names: true, ready: false };
const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function createReminderChoice(
  storage: Pick<typeof AsyncStorage, 'getItem' | 'setItem'> = AsyncStorage,
) {
  const entries = new Map<string, Entry>();
  const loading = new Set<string>();
  const listeners = new Set<() => void>();
  const put = (account: string, entry: Entry) => {
    entries.set(account, entry);
    for (const listener of [...listeners]) listener();
  };
  return {
    get: (account: string): Entry => entries.get(account) ?? start,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async load(account: string) {
      if (loading.has(account) || entries.has(account)) return;
      loading.add(account);
      let saved: Partial<ReminderChoice> = {};
      try {
        saved = JSON.parse((await storage.getItem(PREFIX + account)) ?? '{}') ?? {};
      } catch {
        /* Unreadable is the same as never chosen: off. */
      }
      loading.delete(account);
      if (entries.has(account)) return; // A choice made while loading wins.
      put(account, {
        on: saved.on === true,
        time: isTime(saved.time) ? saved.time : start.time,
        names: saved.names !== false,
        ready: true,
      });
    },
    async change(account: string, patch: Partial<ReminderChoice>) {
      const { on, time, names } = { ...(entries.get(account) ?? start), ...patch };
      put(account, { on, time, names, ready: true });
      try {
        await storage.setItem(PREFIX + account, JSON.stringify({ on, time, names }));
      } catch {
        /* Best effort: the choice still holds until POS closes. */
      }
    },
  };
}
export const reminderChoice = createReminderChoice();

export function useReminderChoice(account: string) {
  const entry = useSyncExternalStore(reminderChoice.subscribe, () => reminderChoice.get(account));
  useEffect(() => void reminderChoice.load(account), [account]);
  return {
    ...entry,
    change: (patch: Partial<ReminderChoice>) => void reminderChoice.change(account, patch),
  };
}

/** "17:30" the way the phone writes times: "5:30 PM". */
export function clockLabel(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
