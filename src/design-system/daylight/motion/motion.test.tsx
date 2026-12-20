import { act, renderHook } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { reduceMotionPreference, reduceTransparencyPreference } from './accessibilityPreferences';
import { daylightTimingConfig } from './animation';
import { daylightHaptics } from './haptics';
import { useReducedMotion, useReduceTransparency } from './hooks';
import { daylightCompletion, daylightDuration, daylightSpring } from './tokens';

jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

test('timing and spring tokens match the Pro motion board', () => {
  expect(daylightDuration).toMatchObject({
    quick: 150,
    standard: 240,
    gentle: 320,
    reduced: 150,
    shake: 300,
    toastHold: 4000,
    highlightFade: 1200,
    shimmer: 1200,
  });
  expect(daylightSpring.snappy).toEqual({ damping: 18, stiffness: 220 });
  expect(daylightSpring.soft).toEqual({ damping: 22, stiffness: 160 });
  expect(daylightCompletion).toMatchObject({
    pressScale: 0.92,
    checkOvershoot: 1.12,
    successHapticDelay: 240,
  });
});

test('timing configs use the token duration, and 150 ms under Reduce Motion', () => {
  expect(daylightTimingConfig('quick').duration).toBe(150);
  expect(daylightTimingConfig('standard').duration).toBe(240);
  expect(daylightTimingConfig('gentle').duration).toBe(320);
  for (const token of ['quick', 'standard', 'gentle'] as const) {
    expect(daylightTimingConfig(token, true).duration).toBe(150);
  }
});

test('useReducedMotion follows the OS setting while mounted', () => {
  const { result } = renderHook(() => useReducedMotion());
  act(() => reduceMotionPreference.set(false));
  expect(result.current).toBe(false);
  act(() => reduceMotionPreference.set(true));
  expect(result.current).toBe(true);
  act(() => reduceMotionPreference.set(false));
});

test('useReduceTransparency follows the OS setting while mounted', () => {
  const { result } = renderHook(() => useReduceTransparency());
  expect(result.current).toBe(false);
  act(() => reduceTransparencyPreference.set(true));
  expect(result.current).toBe(true);
  act(() => reduceTransparencyPreference.set(false));
  expect(result.current).toBe(false);
});

test('haptic helpers follow the Pro board: complete is light then success at 240 ms', () => {
  jest.useFakeTimers();
  daylightHaptics.complete();
  expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  jest.advanceTimersByTime(239);
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
});

test('a completion haptic can be cancelled before the success lands', () => {
  jest.useFakeTimers();
  const cancel = daylightHaptics.complete();
  cancel();
  jest.advanceTimersByTime(500);
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
});

test('selection, error and voice helpers use the documented feedback types', () => {
  daylightHaptics.selection();
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  daylightHaptics.error();
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('error');
  daylightHaptics.voiceStart();
  daylightHaptics.voiceStop();
  expect((Haptics.impactAsync as jest.Mock).mock.calls).toEqual([['light'], ['light']]);
});

test('a failing haptic never throws', async () => {
  (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error('no haptics'));
  expect(() => daylightHaptics.lightImpact()).not.toThrow();
  await Promise.resolve();
});
