import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Circle, Path } from 'react-native-svg';
import { useReducedMotion } from '@/design-system/daylight';
import { waterShape, type Stroke } from '../../logic/shapes';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const calm = Easing.bezier(0.2, 0.8, 0.2, 1);
const FIRST_MS = 220;

/** 0 to 1, once, when the picture is on screen. With Reduce Motion it is simply there. */
export function useDraw(play: boolean, wait: number, duration: number): SharedValue<number> {
  const reduced = useReducedMotion();
  const drawn = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) drawn.value = 1;
    else if (play)
      drawn.value = withDelay(FIRST_MS + wait, withTiming(1, { duration, easing: calm }));
  }, [drawn, duration, play, reduced, wait]);
  return drawn;
}

/** A line that draws itself. */
export function DrawnLine({
  stroke,
  color,
  width,
  play = true,
  wait = 0,
  duration = 700,
}: {
  stroke: Stroke;
  color: string;
  width: number;
  play?: boolean;
  wait?: number;
  duration?: number;
}) {
  const drawn = useDraw(play, wait, duration);
  const { length } = stroke;
  const props = useAnimatedProps(
    () => ({
      strokeDashoffset: length * (1 - drawn.value),
      // A round end would show as a dot before the line begins.
      opacity: drawn.value > 0.01 ? 1 : 0,
    }),
    [length],
  );
  return (
    <AnimatedPath
      d={stroke.d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeDasharray={[length, length]}
      animatedProps={props}
    />
  );
}

/** A dot that grows into its place. */
export function GrownDot({
  x,
  y,
  radius,
  color,
  play = true,
  wait = 0,
}: {
  x: number;
  y: number;
  radius: number;
  color: string;
  play?: boolean;
  wait?: number;
}) {
  const drawn = useDraw(play, wait, 420);
  const props = useAnimatedProps(() => ({ r: radius * drawn.value }), [radius]);
  return <AnimatedCircle cx={x} cy={y} fill={color} animatedProps={props} />;
}

/** Water that rises in a glass. */
export function RisingWater({
  share,
  color,
  play = true,
  wait = 0,
}: {
  share: number;
  color: string;
  play?: boolean;
  wait?: number;
}) {
  const drawn = useDraw(play, wait, 800);
  const props = useAnimatedProps(() => ({ d: waterShape(share * drawn.value) }), [share]);
  return <AnimatedPath fill={color} animatedProps={props} />;
}
