// Import this FIRST in every journey test. It replaces only the device edges (Keychain, network
// status, on-device speech). Everything else is the real app: router, providers, API client.
jest.mock(
  'expo-secure-store',
  () => jest.requireActual<typeof import('./secureStore')>('./secureStore').secureStoreModule,
);
jest.mock(
  '@react-native-community/netinfo',
  () => jest.requireActual<typeof import('./network')>('./network').netInfoModule,
);
jest.mock(
  '@/features/voice/native',
  () => jest.requireActual<typeof import('./voiceNative')>('./voiceNative').nativeModule,
);
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { GestureHandlerRootView: View };
});
// A whole app boot plus several screens is slower than a unit test.
jest.setTimeout(30000);
export {};
