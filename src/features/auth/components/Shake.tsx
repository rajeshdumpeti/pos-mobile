import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { daylightDuration, daylightHaptics, useReducedMotion } from '@/design-system/daylight';

/** A small shake each time `count` goes up: something in here was not right. */
export function Shake({ count, children }: { count: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const seen = useRef(count);
  const x = useSharedValue(0);
  useEffect(() => {
    if (count === seen.current) return;
    seen.current = count;
    daylightHaptics.error();
    if (reduced) return;
    const step = { duration: daylightDuration.shake / 4 };
    x.value = withSequence(
      withTiming(-7, step),
      withTiming(6, step),
      withTiming(-3, step),
      withTiming(0, step),
    );
  }, [count, reduced, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Shakes for a refusal of the server; `shake()` is for something found on the phone. */
export function useShake(refusal?: unknown) {
  const [count, setCount] = useState(0);
  const shake = useCallback(() => setCount((value) => value + 1), []);
  useEffect(() => {
    if (refusal) shake();
  }, [refusal, shake]);
  return { count, shake };
}
