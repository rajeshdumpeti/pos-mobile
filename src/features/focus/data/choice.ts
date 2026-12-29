import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LONGEST_MINUTES } from '../logic/timer';

/** How the end is said, and the minutes of last time. Per account, on this phone, no other content. */
export type FocusChoice = { sound: boolean; vibration: boolean; minutes: number };
type Entry = FocusChoice & { ready: boolean };
const PREFIX = '@pos/focus/choice/v1/';
const start: Entry = { sound: true, vibration: true, minutes: 25, ready: false };
const good = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= LONGEST_MINUTES;

export function createFocusChoice(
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
      let saved: Partial<FocusChoice> = {};
      try {
        saved = JSON.parse((await storage.getItem(PREFIX + account)) ?? '{}') ?? {};
      } catch {
        /* Unreadable is the same as never chosen. */
      }
      loading.delete(account);
      if (entries.has(account)) return; // A choice made while loading wins.
      put(account, {
        sound: saved.sound !== false,
        vibration: saved.vibration !== false,
        minutes: good(saved.minutes) ? saved.minutes : start.minutes,
        ready: true,
      });
    },
    async change(account: string, patch: Partial<FocusChoice>) {
      const { sound, vibration, minutes } = { ...(entries.get(account) ?? start), ...patch };
      put(account, { sound, vibration, minutes, ready: true });
      try {
        await storage.setItem(PREFIX + account, JSON.stringify({ sound, vibration, minutes }));
      } catch {
        /* Best effort: the choice still holds until POS closes. */
      }
    },
  };
}
export const focusChoice = createFocusChoice();

export function useFocusChoice(account: string) {
  const entry = useSyncExternalStore(focusChoice.subscribe, () => focusChoice.get(account));
  useEffect(() => void focusChoice.load(account), [account]);
  return {
    ...entry,
    change: (patch: Partial<FocusChoice>) => void focusChoice.change(account, patch),
  };
}
