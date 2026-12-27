import { useEffect, useId } from 'react';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useTheme } from '@/design-system/theme';
import { waterArt, waterBlue } from '../art';
import { POUR_MS } from '../logic/timing';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/** The drawing is 48 by 68 units. The rim sits 12 units from the top, so a pour can start above. */
export const GLASS_BOX = { width: 48, height: 68, x: -22, y: -12 };
const BODY = 'M-16 0L-12.6 43Q-12 47 0 47.4Q12 47 12.6 43L16 0';
const INSIDE = 'M-14.3 1L-11.3 37Q-11 40.6 0 41Q11 40.6 11.3 37L14.3 1Z';
const FULL_Y = 7.2;
const RISE = 36;

/** One glass. `level` is 0 (empty) to 1 (full) and glides to a new value. Decorative. */
export function WaterGlass({
  size,
  level,
  pouring = false,
  quick = false,
  reduced = false,
  delay = 0,
}: {
  /** Width in points. */
  size: number;
  level: number;
  /** A stream falls from above the rim. */
  pouring?: boolean;
  quick?: boolean;
  reduced?: boolean;
  delay?: number;
}) {
  const mode = useTheme().daylight.mode;
  const art = waterArt[mode];
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ref = (name: string) => `url(#${id}${name})`;
  const water = useSharedValue(delay > 0 && !reduced ? 0 : level);
  const stream = useSharedValue(0);
  useEffect(() => {
    water.value = reduced
      ? level
      : withDelay(
          delay,
          withTiming(level, {
            duration: quick ? POUR_MS.fillQuick : POUR_MS.fill,
            easing: Easing.bezier(0.3, 0.5, 0.4, 1),
          }),
        );
    return () => cancelAnimation(water);
  }, [delay, level, quick, reduced, water]);
  useEffect(() => {
    stream.value = 0;
    if (pouring && !reduced)
      stream.value = withTiming(1, {
        duration: POUR_MS.tilt + (quick ? POUR_MS.fillQuick : POUR_MS.fill),
        easing: Easing.linear,
      });
    return () => cancelAnimation(stream);
  }, [pouring, quick, reduced, stream]);
  // An empty glass keeps its surface under the bottom, out of sight.
  const top = (value: number) => {
    'worklet';
    return FULL_Y + (1 - value) * RISE + (value < 0.02 ? 6 : 0);
  };
  const body = useAnimatedProps(() => ({ y: top(water.value) }));
  const surface = useAnimatedProps(() => ({ cy: top(water.value) }));
  const flow = useAnimatedProps(() => {
    const head = Math.min(1, Math.max(0, (stream.value - 0.16) / 0.18));
    const tail = Math.min(1, Math.max(0, (stream.value - 0.72) / 0.26));
    return { y1: -10 + tail * 48, y2: -10 + head * 48, opacity: head > tail ? 1 : 0 };
  });
  return (
    <Svg
      width={size}
      height={(size * GLASS_BOX.height) / GLASS_BOX.width}
      viewBox={`${GLASS_BOX.x} ${GLASS_BOX.y} ${GLASS_BOX.width} ${GLASS_BOX.height}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id={`${id}water`}>
          <Stop offset="0" stopColor={waterBlue.edge} />
          <Stop offset="0.16" stopColor={waterBlue.middle} />
          <Stop offset="0.34" stopColor={waterBlue.bright} />
          <Stop offset="0.6" stopColor={waterBlue.middle} />
          <Stop offset="0.88" stopColor={waterBlue.edge} />
          <Stop offset="1" stopColor={waterBlue.stream} />
        </LinearGradient>
        <LinearGradient id={`${id}depth`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={waterBlue.deep} stopOpacity="0" />
          <Stop offset="1" stopColor={waterBlue.deep} stopOpacity="0.45" />
        </LinearGradient>
        <LinearGradient id={`${id}top`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={waterBlue.surfaceLight} />
          <Stop offset="1" stopColor={waterBlue.surfaceDark} />
        </LinearGradient>
        <LinearGradient id={`${id}glass`}>
          <Stop offset="0" stopColor={art.outline} stopOpacity="0.5" />
          <Stop offset="0.24" stopColor={art.shine} stopOpacity={0.34 * art.shineSoft} />
          <Stop offset="0.45" stopColor={art.shine} stopOpacity="0.04" />
          <Stop offset="0.84" stopColor={art.shine} stopOpacity={0.22 * art.shineSoft} />
          <Stop offset="1" stopColor={art.outline} stopOpacity="0.55" />
        </LinearGradient>
        <LinearGradient id={`${id}base`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.baseTop} />
          <Stop offset="1" stopColor={art.baseBottom} />
        </LinearGradient>
        <RadialGradient id={`${id}shadow`}>
          <Stop offset="0" stopColor={art.shadow} stopOpacity={art.shadowStrength} />
          <Stop offset="1" stopColor={art.shadow} stopOpacity="0" />
        </RadialGradient>
        <ClipPath id={`${id}inside`}>
          <Path d={INSIDE} />
        </ClipPath>
      </Defs>
      <Ellipse cx={3} cy={48} rx={21} ry={5} fill={ref('shadow')} />
      <Path d={`${BODY}Z`} fill={art.glassFill} />
      <G clipPath={ref('inside')}>
        <AnimatedRect animatedProps={body} x={-16} width={32} height={42} fill={ref('water')} />
        <AnimatedRect animatedProps={body} x={-16} width={32} height={42} fill={ref('depth')} />
        <AnimatedEllipse animatedProps={surface} cx={0} rx={13.9} ry={3.5} fill={ref('top')} />
      </G>
      {pouring && !reduced ? (
        <>
          <AnimatedLine
            animatedProps={flow}
            x1={1}
            x2={1}
            stroke={waterBlue.stream}
            strokeWidth={4.6}
            strokeLinecap="round"
          />
          <AnimatedLine
            animatedProps={flow}
            x1={0.2}
            x2={0.2}
            stroke={waterBlue.streamShine}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </>
      ) : null}
      <Path d={`${BODY}Z`} fill={ref('glass')} />
      <Path
        d="M-11.9 40.4Q0 43 11.9 40.4L12.6 43Q12 47 0 47.4Q-12 47 -12.6 43Z"
        fill={ref('base')}
      />
      <Path d={BODY} fill="none" stroke={art.outline} strokeWidth={0.9} />
      <Ellipse
        cx={0}
        cy={0}
        rx={16}
        ry={4.1}
        fill={art.shine}
        fillOpacity={0.28 * art.shineSoft}
        stroke={art.outline}
        strokeWidth={1}
      />
      <Path
        d="M-15 1.4A15 3.4 0 0 0 9 3"
        fill="none"
        stroke={art.shine}
        strokeOpacity={art.shineSoft}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
      <Path
        d="M-11 9L-8.9 34"
        stroke={art.shine}
        strokeOpacity={0.9 * art.shineSoft}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}
