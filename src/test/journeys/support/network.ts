// Test-only controllable connectivity, backing the mocked @react-native-community/netinfo.
type NetState = { isConnected: boolean; isInternetReachable: boolean };
let current: NetState = { isConnected: true, isInternetReachable: true };
const listeners = new Set<(state: NetState) => void>();

export const netInfoModule = {
  __esModule: true,
  default: {
    addEventListener: (listener: (state: NetState) => void) => {
      listeners.add(listener);
      listener(current);
      return () => void listeners.delete(listener);
    },
    fetch: async () => current,
  },
};

export const network = {
  /** Simulates the phone losing or regaining its connection. */
  set(online: boolean) {
    current = { isConnected: online, isInternetReachable: online };
    listeners.forEach((listener) => listener(current));
  },
  reset() {
    current = { isConnected: true, isInternetReachable: true };
    listeners.clear();
  },
};
