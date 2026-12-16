// Test-only in-memory Keychain, backing the mocked expo-secure-store.
const values = new Map<string, string>();
export const secureStoreModule = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => values.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void values.set(key, value),
  deleteItemAsync: async (key: string) => void values.delete(key),
};
export const secureStoreContents = {
  has: (key: string) => values.has(key),
  keys: () => [...values.keys()],
  set: (key: string, value: string) => void values.set(key, value),
  clear: () => values.clear(),
};
