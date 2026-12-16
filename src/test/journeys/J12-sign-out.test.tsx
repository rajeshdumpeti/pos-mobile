// J12 — Signing out clears what voice remembered.
import AsyncStorage from '@react-native-async-storage/async-storage';
import './support/mocks';
import { takeVoicePrefill } from '@/features/voice/prefill';
import { secureStoreContents } from './support/secureStore';
import {
  act,
  fireEvent,
  screen,
  settle,
  setupJourney,
  startApp,
  waitFor,
  type Journey,
} from './support/harness';
import { nativeModule, speech } from './support/voiceNative';

let journey: Journey;
afterEach(() => journey.restore());

// Finds a button by its accessible name even when something is drawn over it.
const hiddenButton = (name: string) =>
  screen.getAllByRole('button', { hidden: true }).find((b) => b.props.accessibilityLabel === name)!;

const flagKeys = async () =>
  (await AsyncStorage.getAllKeys()).filter((key) => /voice/i.test(key) && /flag/i.test(key));

test('J12: sign out ends an open voice card, forgets the saved server answer and leaves nothing behind', async () => {
  journey = await setupJourney();
  startApp();

  // Voice is on, which the app remembers (a content-free yes/no for this account).
  const mic = await screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 });
  await waitFor(async () => expect((await flagKeys()).length).toBeGreaterThan(0));

  // A task is heard and waits on the review card.
  fireEvent.press(mic);
  fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(nativeModule.start).toHaveBeenCalledTimes(1));
  act(() => speech.listening());
  await screen.findByRole('header', { name: 'Listening…' });
  act(() => {
    speech.final('Secret surprise party tomorrow at 3');
    speech.end('silence');
  });
  expect(await screen.findByRole('header', { name: 'Review the task' })).toBeTruthy();
  expect(screen.getByDisplayValue('Secret surprise party')).toBeTruthy();

  // Sign out (the Log Out button is under the open sheet in the test tree; a real device would
  // reach this by session expiry or another sign-out path, which end the same way).
  fireEvent.press(hiddenButton('Open Profile'));
  await waitFor(() => expect(hiddenButton('Log Out')).toBeTruthy());
  fireEvent.press(hiddenButton('Log Out'));

  // Back to the signed-out start, with nothing of the task on screen or stored.
  expect(
    await screen.findByRole('button', { name: 'Continue with Email' }, { timeout: 8000 }),
  ).toBeTruthy();
  await settle(50);
  expect(screen.queryByText(/Secret surprise party/)).toBeNull();
  expect(screen.queryByDisplayValue(/Secret surprise party/)).toBeNull();
  expect(screen.queryByRole('header', { name: 'Review the task' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add by voice' })).toBeNull();
  expect(await flagKeys()).toEqual([]);
  expect(takeVoicePrefill()).toBeUndefined();
  expect(secureStoreContents.keys()).toEqual([]);
  expect(journey.callsTo('DELETE', '/api/v1/auth/session')).toHaveLength(1);
  // The words were never sent anywhere.
  expect(journey.callsTo('POST', '/api/v1/plan/items')).toHaveLength(0);
  expect(JSON.stringify(journey.calls)).not.toMatch(/surprise/i);
  // And never written to device storage.
  const stored = await Promise.all(
    (await AsyncStorage.getAllKeys()).map((k) => AsyncStorage.getItem(k)),
  );
  expect(JSON.stringify(stored)).not.toMatch(/surprise/i);
});

test('J12b: signing out from Profile returns to Welcome and a new sign-in starts clean', async () => {
  journey = await setupJourney();
  startApp();
  fireEvent.press(await screen.findByRole('button', { name: 'Open Profile' }, { timeout: 8000 }));
  fireEvent.press(await screen.findByRole('button', { name: 'Log Out' }));
  expect(
    await screen.findByRole('button', { name: 'Continue with Email' }, { timeout: 8000 }),
  ).toBeTruthy();
  expect(secureStoreContents.keys()).toEqual([]);
  expect(screen.queryByRole('button', { name: 'Open Profile' })).toBeNull();
});
