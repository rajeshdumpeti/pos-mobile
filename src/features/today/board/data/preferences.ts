import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** What Today shows. Two yes/no choices per account on this phone, and nothing else. */
export type TodayPreferences = { hideSun: boolean; hideTraining: boolean };
type Entry = TodayPreferences & { ready: boolean };
const PREFIX = '@pos/today/v1/';
const start: Entry = { hideSun: false, hideTraining: false, ready: false };

export function createTodayPreferences(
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
      let saved: Partial<TodayPreferences> = {};
      try {
        saved = JSON.parse((await storage.getItem(PREFIX + account)) ?? '{}') ?? {};
      } catch {
        /* Unreadable means nothing was hidden. */
      }
      loading.delete(account);
      if (entries.has(account)) return; // A choice made while loading wins.
      put(account, {
        hideSun: saved.hideSun === true,
        hideTraining: saved.hideTraining === true,
        ready: true,
      });
    },
    async change(account: string, patch: Partial<TodayPreferences>) {
      const { hideSun, hideTraining } = { ...(entries.get(account) ?? start), ...patch };
      put(account, { hideSun, hideTraining, ready: true });
      try {
        await storage.setItem(PREFIX + account, JSON.stringify({ hideSun, hideTraining }));
      } catch {
        /* Best effort: the choice still holds until POS closes. */
      }
    },
  };
}
export const todayPreferences = createTodayPreferences();

export function useTodayPreferences(account: string) {
  const entry = useSyncExternalStore(todayPreferences.subscribe, () =>
    todayPreferences.get(account),
  );
  useEffect(() => void todayPreferences.load(account), [account]);
  return {
    ...entry,
    change: (patch: Partial<TodayPreferences>) => void todayPreferences.change(account, patch),
  };
}
