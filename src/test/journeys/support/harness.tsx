// Test-only. Boots the real Expo Router app (`app/`, real layouts, real providers) against the
// fake API. Controls are found only by role, label or text, so these journeys keep passing when
// the screens are restyled. Import './mocks' before this file.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { AppState, Platform } from 'react-native';
import { ACCOUNT_ID, ZONE, createFakeApi, type FakeApi, type FakeApiOptions } from './fakeApi';
import { network } from './network';
import { secureStoreContents } from './secureStore';
import { resetVoiceNative } from './voiceNative';

// expo-router's testing library installs its own minimal reanimated mock when it is imported.
// Patch that same object so the app's motion hooks exist and animations finish at once, which
// lets panels open and close.
// eslint-disable-next-line @typescript-eslint/no-require-imports
Object.assign(require('react-native-reanimated'), {
  useReducedMotion: () => false,
  withTiming: (value: number, _config: object, completion?: (finished: boolean) => void) => {
    completion?.(true);
    return value;
  },
});

// The app's API clients capture `fetch` once, when their module first loads. So install one stable
// function now (before any app code loads) that forwards to whichever fake API is current.
let currentApi: FakeApi | undefined;
global.fetch = ((...args: Parameters<typeof fetch>) => currentApi!.fetch(...args)) as typeof fetch;

const REFRESH_KEY = 'com.pos.auth.refresh.v1';
const INSTALL_MARKER_KEY = '@pos/install-marker-v1';

export type Journey = FakeApi & { restore: () => void };

/**
 * Call in beforeEach. Replaces the network with the fake API, pins the device time zone, turns the
 * Voice build flag on (iOS), and optionally leaves a saved session in the Keychain.
 */
export async function setupJourney(
  options: FakeApiOptions & { signedIn?: boolean; voiceBuild?: boolean } = {},
): Promise<Journey> {
  const { signedIn = true, voiceBuild = true, ...apiOptions } = options;
  const api = createFakeApi(apiOptions);
  currentApi = api;
  const originalVoice = process.env.EXPO_PUBLIC_VOICE_ENABLED;
  process.env.EXPO_PUBLIC_VOICE_ENABLED = voiceBuild ? 'true' : 'false';
  Platform.OS = 'ios';
  const resolved = Intl.DateTimeFormat.prototype.resolvedOptions;
  const zoneSpy = jest
    .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...resolved.call(this), timeZone: ZONE };
    });
  // The test AppState mock does not always return a subscription.
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
  network.reset();
  resetVoiceNative();
  secureStoreContents.clear();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(INSTALL_MARKER_KEY, '1');
  if (signedIn)
    secureStoreContents.set(
      REFRESH_KEY,
      JSON.stringify({
        version: 1,
        refreshCredential: 'journey-refresh-token-0123456789',
        account: {
          accountId: ACCOUNT_ID,
          onboardingRequired: apiOptions.onboardingRequired ?? false,
        },
      }),
    );
  return Object.assign(api, {
    restore: () => {
      process.env.EXPO_PUBLIC_VOICE_ENABLED = originalVoice;
      zoneSpy.mockRestore();
    },
  });
}

/** Starts the app at a URL. Default is the entry route, which sends people where they belong. */
export function startApp(initialUrl = '/') {
  return renderRouter('./app', { initialUrl });
}

/** The + in the bar opens Quick Log. Today has no Add or mic button any more (UI-M1). */
export async function openQuickLog() {
  fireEvent.press(await screen.findByRole('button', { name: 'Open Quick Log' }, { timeout: 8000 }));
}

/** Opens Quick Log and returns its "Say it" button, which is spoken as "Add by voice". */
export async function findMicInQuickLog() {
  await openQuickLog();
  return screen.findByRole('button', { name: 'Add by voice' }, { timeout: 8000 });
}

/** Waits for a control that is found by role and accessible name. */
export async function findButton(name: string | RegExp, timeout = 5000) {
  return screen.findByRole('button', { name }, { timeout });
}

/** renderRouter turns on Jest's fake timers, so "waiting" means moving the clock forward. */
export async function settle(ms = 0) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

export { act, fireEvent, screen, waitFor, within };
