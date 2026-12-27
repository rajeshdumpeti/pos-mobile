import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Two yes/no choices per account, kept on this phone only: show Water on Today, and remind me.
 * No count and no other content.
 */
export type WaterPreferences = {
  hidden: boolean;
  /** `ask` until the user has answered once. */
  reminders: 'ask' | 'on' | 'off';
};
type Entry = WaterPreferences & { ready: boolean };

const PREFIX = '@pos/water/v1/';
const start: Entry = { hidden: false, reminders: 'ask', ready: false };

export function createWaterPreferences(
  storage: Pick<typeof AsyncStorage, 'getItem' | 'setItem'> = AsyncStorage,
) {
  const entries = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  const loading = new Set<string>();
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
      let saved: Partial<WaterPreferences> = {};
      try {
        saved = JSON.parse((await storage.getItem(PREFIX + account)) ?? '{}') ?? {};
      } catch {
        /* Unreadable is the same as never answered. */
      }
      loading.delete(account);
      if (entries.has(account)) return; // A choice made while loading wins.
      put(account, {
        hidden: saved.hidden === true,
        reminders: saved.reminders === 'on' || saved.reminders === 'off' ? saved.reminders : 'ask',
        ready: true,
      });
    },
    async change(account: string, patch: Partial<WaterPreferences>) {
      const next = { ...(entries.get(account) ?? start), ...patch, ready: true };
      put(account, next);
      try {
        await storage.setItem(
          PREFIX + account,
          JSON.stringify({ hidden: next.hidden, reminders: next.reminders }),
        );
      } catch {
        /* Best effort: the choice still holds until POS closes. */
      }
    },
  };
}

export const waterPreferences = createWaterPreferences();

export function useWaterPreferences(account: string) {
  const entry = useSyncExternalStore(waterPreferences.subscribe, () =>
    waterPreferences.get(account),
  );
  useEffect(() => void waterPreferences.load(account), [account]);
  return {
    ...entry,
    change: (patch: Partial<WaterPreferences>) => void waterPreferences.change(account, patch),
  };
}
