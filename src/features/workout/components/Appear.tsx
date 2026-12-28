import { useEffect, type ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { daylightTimingConfig, useReducedMotion } from '@/design-system/daylight';

/** New content rises a few points while it fades in, one part after another. Only once. */
export function Appear({
  children,
  order = 0,
  style,
}: {
  children: ReactNode;
  order?: number;
  style?: ViewStyle;
}) {
  const reduced = useReducedMotion();
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withDelay(
      reduced ? 0 : Math.min(order, 6) * 45,
      withTiming(1, daylightTimingConfig('gentle', reduced)),
    );
  }, [order, reduced, shown]);
  const animated = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: reduced ? 0 : (1 - shown.value) * 10 }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
