import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * After an account was deleted: takes everything of it off this phone. Every part of POS keeps its
 * notes under "@pos/…/<account>", so new parts are covered too. Notes of another account stay.
 */
export async function forgetAccountOnPhone(
  account: string,
  storage: Pick<typeof AsyncStorage, 'getAllKeys' | 'multiRemove'> = AsyncStorage,
): Promise<void> {
  try {
    const keys = (await storage.getAllKeys()).filter(
      (key) =>
        key.startsWith('@pos/') &&
        // The voice answer names its account inside.
        (key.endsWith(`/${account}`) || key === '@pos/voice-flag-cache'),
    );
    if (keys.length > 0) await storage.multiRemove(keys);
  } catch {
    /* Nothing else can be done here, and the account itself is gone. */
  }
}
