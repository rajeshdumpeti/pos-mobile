import * as Haptics from 'expo-haptics';

import { daylightCompletion } from './tokens';

/**
 * Haptic helpers following the Daylight Pro motion board. Every call is best effort: a device
 * without haptics, or with system haptics off, simply does nothing. Haptics are not reduced
 * under Reduce Motion (spec: "Haptics stay").
 */
function quiet(result: Promise<unknown> | undefined) {
  void Promise.resolve(result).catch(() => undefined);
}

export const daylightHaptics = {
  /** Tab switch, wordmark settle. */
  selection: () => quiet(Haptics.selectionAsync?.()),
  /** Completion circle press. */
  lightImpact: () => quiet(Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle.Light)),
  success: () => quiet(Haptics.notificationAsync?.(Haptics.NotificationFeedbackType.Success)),
  error: () => quiet(Haptics.notificationAsync?.(Haptics.NotificationFeedbackType.Error)),
  /** Completion: light impact now, success at 240 ms. Returns a cancel function. */
  complete() {
    daylightHaptics.lightImpact();
    const timer = setTimeout(daylightHaptics.success, daylightCompletion.successHapticDelay);
    return () => clearTimeout(timer);
  },
  /** Voice listening start and stop: light, light. */
  voiceStart: () => daylightHaptics.lightImpact(),
  voiceStop: () => daylightHaptics.lightImpact(),
};
