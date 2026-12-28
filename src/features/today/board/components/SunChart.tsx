import { useEffect, useRef } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line } from 'react-native-svg';
import { useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { sunColors } from '../art';
import { SUN_BOX, sunRays, type Ray, type SunPart } from '../logic/sun';

const AnimatedLine = Animated.createAnimatedComponent(Line);

/**
 * The sun: a round bar chart. One ray is one real thing, and it lights up when the thing is done.
 * Decorative for screen readers: the words beside it say the same.
 */
export function SunChart({
  parts,
  size,
  small = false,
  unknown = false,
  delay = 0,
}: {
  parts: readonly SunPart[];
  size: number;
  /** For the 7 days: shorter rays from a small middle, and no movement. */
  small?: boolean;
  /** Nothing is known about this day: a dotted ring. */
  unknown?: boolean;
  /** Wait this long before a new ray lights up. */
  delay?: number;
}) {
  const { daylight } = useTheme();
  const { rays, width } = sunRays(parts, small ? 42 : 48, 93);
  const colors = sunColors[daylight.mode];
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${SUN_BOX} ${SUN_BOX}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {unknown ? (
        <Circle
          cx={100}
          cy={100}
          r={62}
          fill="none"
          stroke={daylight.colors.circleRing}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray="1 20.6"
        />
      ) : (
        rays.map((ray, index) => (
          <SunRay
            key={ray.key}
            ray={ray}
            color={colors[ray.kind]}
            track={daylight.colors.track}
            width={width}
            still={small}
            delay={delay}
            order={index}
          />
        ))
      )}
    </Svg>
  );
}

function SunRay({
  ray,
  color,
  track,
  width,
  still,
  delay,
  order,
}: {
  ray: Ray;
  color: string;
  track: string;
  width: number;
  still: boolean;
  delay: number;
  order: number;
}) {
  const reduced = useReducedMotion();
  const calm = still || reduced;
  const length = useSharedValue(calm ? ray.fill : 0);
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current ? 200 + order * 22 : delay;
    first.current = false;
    length.value = calm
      ? ray.fill
      : withDelay(
          wait,
          withTiming(ray.fill, { duration: 700, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }),
        );
    // A ray keeps growing to its goal when others move; only its own fill starts it again.
  }, [calm, length, ray.fill]);
  const { from, to } = ray;
  const lit = useAnimatedProps(
    () => ({
      x2: from.x + (to.x - from.x) * length.value,
      y2: from.y + (to.y - from.y) * length.value,
      opacity: length.value > 0.001 ? 1 : 0,
    }),
    [from.x, from.y, to.x, to.y],
  );
  const line = { x1: from.x, y1: from.y, strokeWidth: width, strokeLinecap: 'round' as const };
  return (
    <>
      <Line {...line} x2={to.x} y2={to.y} stroke={track} />
      {still ? (
        ray.fill > 0 ? (
          <Line
            {...line}
            x2={from.x + (to.x - from.x) * ray.fill}
            y2={from.y + (to.y - from.y) * ray.fill}
            stroke={color}
          />
        ) : null
      ) : (
        <AnimatedLine {...line} stroke={color} animatedProps={lit} />
      )}
    </>
  );
}
