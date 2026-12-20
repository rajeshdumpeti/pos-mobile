import {
  Easing,
  withSpring,
  withTiming,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

import {
  daylightBezier,
  daylightDuration,
  daylightSpring,
  type DaylightSpringToken,
} from './tokens';

export type DaylightTimingToken = 'quick' | 'standard' | 'gentle';

export function daylightTimingConfig(
  token: DaylightTimingToken,
  reduced = false,
): WithTimingConfig {
  const [x1, y1, x2, y2] = daylightBezier[token];
  return {
    duration: reduced ? daylightDuration.reduced : daylightDuration[token],
    easing: Easing.bezier(x1, y1, x2, y2),
  };
}

export function daylightSpringConfig(token: DaylightSpringToken): WithSpringConfig {
  return { ...daylightSpring[token] };
}

/**
 * Animate a value that carries movement (position, scale). Under Reduce Motion it jumps to the
 * target with no movement; pair it with an opacity change that uses `withFade`.
 */
export function withMove(to: number, token: DaylightSpringToken, reduced: boolean) {
  'worklet';
  return reduced ? to : withSpring(to, daylightSpringConfig(token));
}

/** Animate an opacity or color-like value. Under Reduce Motion it is a 150 ms crossfade. */
export function withFade(to: number, token: DaylightTimingToken, reduced: boolean) {
  'worklet';
  return withTiming(to, daylightTimingConfig(token, reduced));
}
