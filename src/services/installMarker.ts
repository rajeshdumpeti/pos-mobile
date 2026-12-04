import AsyncStorage from '@react-native-async-storage/async-storage';

const INSTALL_MARKER_KEY = '@pos/install-marker-v1';

/**
 * One content-free flag: "this install has run before". It lives in app storage, which iOS deletes
 * with the app, unlike the Keychain. It holds no credential or account data.
 */
export const installMarkerStore = {
  read: async (): Promise<boolean> => (await AsyncStorage.getItem(INSTALL_MARKER_KEY)) === '1',
  write: (): Promise<void> => AsyncStorage.setItem(INSTALL_MARKER_KEY, '1'),
};
