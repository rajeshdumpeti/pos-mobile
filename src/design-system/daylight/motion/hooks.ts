import { useSyncExternalStore } from 'react';

import { reduceMotionPreference, reduceTransparencyPreference } from './accessibilityPreferences';

/** iOS Reduce Motion. Every Daylight animation reads this and falls back to a 150 ms fade. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    reduceMotionPreference.subscribe,
    reduceMotionPreference.get,
    reduceMotionPreference.get,
  );
}

/** iOS Reduce Transparency. The glass tab bar becomes a solid surface when this is on. */
export function useReduceTransparency(): boolean {
  return useSyncExternalStore(
    reduceTransparencyPreference.subscribe,
    reduceTransparencyPreference.get,
    reduceTransparencyPreference.get,
  );
}
