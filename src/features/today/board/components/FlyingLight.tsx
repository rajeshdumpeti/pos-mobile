import { useEffect } from 'react';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/design-system/theme';
import { FLIGHT_MS } from '../art';

export type Flight = {
  id: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
};
const SIZE = 26;

/** The done moment: a small light leaves the finished thing and lands in the sun. */
export function FlyingLight({ flight, onLanded }: { flight: Flight; onLanded: () => void }) {
  const { colors, elevation } = useTheme().daylight;
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withTiming(
      1,
      { duration: FLIGHT_MS, easing: Easing.bezier(0.4, 0, 0.3, 1) },
      (finished) => {
        if (finished) runOnJS(onLanded)();
      },
    );
    // One light, one flight.
  }, []);
  const { from, to } = flight;
  const style = useAnimatedStyle(() => {
    const t = way.value;
    // A soft bow, so it does not travel in a straight line.
    const bow = Math.sin(t * Math.PI) * 34;
    return {
      opacity: t < 0.12 ? t / 0.12 : t > 0.88 ? (1 - t) / 0.12 : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * t + bow - SIZE / 2 },
        { translateY: from.y + (to.y - from.y) * t - SIZE / 2 },
        { scale: 0.5 + Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) * 0.7 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="flying-light"
      style={[
        {
          position: 'absolute',
          left: 0,
          top: 0,
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          backgroundColor: colors.accent,
          ...elevation.accentGlow,
        },
        style,
      ]}
    />
  );
}
