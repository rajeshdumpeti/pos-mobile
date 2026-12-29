import { useEffect } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const ARCH = { cx: 68, base: 72, rx: 56, ry: 64 };
/** Where the sun stood on the page before, so it travels on instead of starting again. */
const last = { at: 0.1 };

/**
 * The POS mark as a guide: the sun moves along the arch as a person gets further. 0 is the left
 * foot, 1 the right one. Decorative; with Reduce Motion it simply stands there.
 */
export function AuthSun({
  to,
  from,
  width = 64,
  delay = 0,
}: {
  to: number;
  /** Without it, the sun comes from where it was on the last page. */
  from?: number;
  width?: number;
  delay?: number;
}) {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const at = useSharedValue(reduced ? to : (from ?? last.at));
  useEffect(() => {
    last.at = to;
    at.value = reduced
      ? to
      : withDelay(
          delay,
          withTiming(to, { duration: width > 100 ? 1100 : 700, easing: Easing.out(Easing.cubic) }),
        );
  }, [at, delay, reduced, to, width]);
  const place = useAnimatedProps(() => {
    const angle = Math.PI * (1 - at.value);
    return {
      cx: ARCH.cx + ARCH.rx * Math.cos(angle),
      cy: ARCH.base - ARCH.ry * Math.sin(angle),
    };
  });
  return (
    <Svg
      width={width}
      height={(width * 80) / 136}
      viewBox="0 0 136 80"
      style={{ overflow: 'visible' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="auth-mark"
    >
      <Path
        d={`M${ARCH.cx - ARCH.rx} ${ARCH.base} A${ARCH.rx} ${ARCH.ry} 0 0 1 ${ARCH.cx + ARCH.rx} ${ARCH.base}`}
        fill="none"
        stroke={colors.ink}
        strokeWidth={11}
        strokeLinecap="round"
      />
      <AnimatedCircle animatedProps={place} r={30} fill={colors.accent} opacity={0.16} />
      <AnimatedCircle animatedProps={place} r={19} fill={colors.accent} />
    </Svg>
  );
}
