import AsyncStorage from '@react-native-async-storage/async-storage';

/** Whether the coach speaks. `on` is missing until the person said yes or no. No other content. */
type Entry = { on?: boolean; ready: boolean };
const PREFIX = '@pos/spoken-coach/v1/';
const start: Entry = { ready: false };

export function createSpokenChoice(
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
      const saved = await storage.getItem(PREFIX + account).catch(() => null);
      loading.delete(account);
      if (entries.has(account)) return; // A choice made while loading wins.
      put(account, {
        ready: true,
        on: saved === 'on' ? true : saved === 'off' ? false : undefined,
      });
    },
    async change(account: string, on: boolean) {
      put(account, { on, ready: true });
      // Best effort: the choice still holds until POS closes.
      await storage.setItem(PREFIX + account, on ? 'on' : 'off').catch(() => undefined);
    },
  };
}
export const spokenChoice = createSpokenChoice();
