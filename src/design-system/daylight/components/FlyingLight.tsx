import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/design-system/theme';
import { useReducedMotion } from '../motion';

/** How long the light needs from the finished thing to where it is counted. */
export const FLIGHT_MS = 850;

type Flight = {
  id: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
};
const SIZE = 26;

/**
 * The done moment, the same everywhere in POS: a small light leaves the finished thing and lands
 * where it is counted. Put `root` on a view that covers both, and `light` as its last child.
 * `fly` answers false when there is nothing to see, for example with reduced motion. Then `landed`
 * runs at once.
 */
export function useFlyingLight() {
  const reduced = useReducedMotion();
  const root = useRef<View>(null);
  const count = useRef(0);
  /** Of the light in the air. A new light takes its place, and then it counts as landed. */
  const pending = useRef<() => void>(undefined);
  const [flight, setFlight] = useState<Flight>();
  const land = useCallback(() => {
    const landed = pending.current;
    pending.current = undefined;
    landed?.();
  }, []);
  const fly = useCallback(
    (
      from: RefObject<View | null> | undefined,
      to: RefObject<View | null>,
      landed?: () => void,
    ): boolean => {
      if (reduced || !root.current || !from?.current || !to.current) {
        landed?.();
        return false;
      }
      root.current.measureInWindow((x0, y0, _w, height) =>
        from.current?.measureInWindow((x1, y1, w1, h1) =>
          to.current?.measureInWindow((x2, y2, w2, h2) => {
            const end = { x: x2 - x0 + w2 / 2, y: y2 - y0 + h2 / 2 };
            // Scrolled away: it is counted all the same.
            if (![x1, y1, end.x, end.y].every(Number.isFinite) || end.y < 0 || end.y > height)
              return landed?.();
            land();
            pending.current = landed;
            count.current += 1;
            setFlight({
              id: count.current,
              from: { x: x1 - x0 + w1 / 2, y: y1 - y0 + h1 / 2 },
              to: end,
            });
          }),
        ),
      );
      return true;
    },
    [land, reduced],
  );
  const light = flight ? (
    <FlyingLight
      key={`light-${flight.id}`}
      flight={flight}
      onLanded={() => {
        setFlight((now) => (now?.id === flight.id ? undefined : now));
        land();
      }}
    />
  ) : null;
  return { root, light, fly };
}

function FlyingLight({ flight, onLanded }: { flight: Flight; onLanded: () => void }) {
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
