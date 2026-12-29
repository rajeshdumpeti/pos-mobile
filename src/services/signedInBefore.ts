import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@pos/signed-in-before/v1';

/**
 * One yes or no: "somebody has signed in on this phone before". It decides only whether Welcome says
 * "Welcome to POS" or "Welcome back". It never holds a name, an email or an account.
 */
export function createSignedInBefore(
  storage: Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'> = AsyncStorage,
) {
  let before = false;
  const listeners = new Set<() => void>();
  const put = (next: boolean) => {
    if (next === before) return;
    before = next;
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => before,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    load: async () => {
      try {
        if ((await storage.getItem(KEY)) === '1') put(true);
      } catch {
        // Then Welcome greets as if it were the first time. Both ways in are on it anyway.
      }
    },
    remember: async () => {
      if (before) return;
      put(true);
      await storage.setItem(KEY, '1').catch(() => undefined);
    },
    /** After an account was deleted. */
    forget: async () => {
      put(false);
      await storage.removeItem(KEY).catch(() => undefined);
    },
  };
}
export type SignedInBefore = ReturnType<typeof createSignedInBefore>;
export const signedInBefore = createSignedInBefore();
