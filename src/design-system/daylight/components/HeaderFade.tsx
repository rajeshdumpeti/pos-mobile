import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/design-system/theme';

import { withFade } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';

/** How far under the clock the page still fades. */
const FADE = 26;

/**
 * The page colour behind the clock, fading out just under it, so what scrolls up there gets softer
 * and is never cut by a hard line. Nothing is drawn while the page stands at its top.
 */
export function HeaderFade({ top, shown }: { top: number; shown: boolean }) {
  const { width } = useWindowDimensions();
  const { pageBase } = useTheme().daylight.layered;
  const reduced = useReducedMotion();
  const seen = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    seen.value = withFade(shown ? 1 : 0, 'quick', reduced);
  }, [reduced, seen, shown]);
  const style = useAnimatedStyle(() => ({ opacity: seen.value }));
  const height = top + FADE;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="header-fade"
      style={[StyleSheet.absoluteFill, { height }, style]}
    >
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="header-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={pageBase} stopOpacity={1} />
            <Stop offset={top / height} stopColor={pageBase} stopOpacity={1} />
            <Stop offset={(top + FADE * 0.5) / height} stopColor={pageBase} stopOpacity={0.55} />
            <Stop offset={1} stopColor={pageBase} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#header-fade)" />
      </Svg>
    </Animated.View>
  );
}
