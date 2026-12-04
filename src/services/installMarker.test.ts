import AsyncStorage from '@react-native-async-storage/async-storage';
import { installMarkerStore } from './installMarker';

beforeEach(() => AsyncStorage.clear());

test('the marker is absent on a fresh install and present once written', async () => {
  expect(await installMarkerStore.read()).toBe(false);
  await installMarkerStore.write();
  expect(await installMarkerStore.read()).toBe(true);
});

test('the marker stores only a flag, never credential or account data', async () => {
  await installMarkerStore.write();
  const keys = await AsyncStorage.getAllKeys();
  expect(keys).toEqual(['@pos/install-marker-v1']);
  expect(await AsyncStorage.getItem('@pos/install-marker-v1')).toBe('1');
});
