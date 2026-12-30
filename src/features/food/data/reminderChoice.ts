import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FoodReminderTime } from '../logic/reminders';

/** Off until the person switches it on. Per account, on this phone only, and nothing about food. */
export type FoodReminderChoice = { on: boolean; time: FoodReminderTime };
type Entry = FoodReminderChoice & { ready: boolean };
const PREFIX = '@pos/food/reminder/v1/';
const start: Entry = { on: false, time: 'dinner', ready: false };

export function createFoodReminderChoice(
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
      let saved: Partial<FoodReminderChoice> = {};
      try {
        saved = JSON.parse((await storage.getItem(PREFIX + account)) ?? '{}') ?? {};
      } catch {
        /* Unreadable is the same as never chosen: off. */
      }
      loading.delete(account);
      if (entries.has(account)) return; // A choice made while loading wins.
      put(account, {
        on: saved.on === true,
        time: saved.time === 'lunch' ? 'lunch' : 'dinner',
        ready: true,
      });
    },
    async change(account: string, patch: Partial<FoodReminderChoice>) {
      const { on, time } = { ...(entries.get(account) ?? start), ...patch };
      put(account, { on, time, ready: true });
      try {
        await storage.setItem(PREFIX + account, JSON.stringify({ on, time }));
      } catch {
        /* Best effort: the choice still holds until POS closes. */
      }
    },
  };
}
export const foodReminderChoice = createFoodReminderChoice();

export function useFoodReminderChoice(account: string) {
  const entry = useSyncExternalStore(foodReminderChoice.subscribe, () =>
    foodReminderChoice.get(account),
  );
  useEffect(() => void foodReminderChoice.load(account), [account]);
  return {
    ...entry,
    change: (patch: Partial<FoodReminderChoice>) => void foodReminderChoice.change(account, patch),
  };
}
