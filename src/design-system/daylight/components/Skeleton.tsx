import React, { useEffect, type ReactNode } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { daylightTimingConfig } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { daylightDuration } from '../motion/tokens';
import type { DaylightRadiusToken } from '../tokens';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: DaylightRadiusToken;
  /** A circle of `height` points; ignores `width` and `radius`. */
  circle?: boolean;
  style?: StyleProp<ViewStyle>;
};

const DIM = 0.55;

/**
 * A placeholder shape. Shimmers over 1.2 s; static under Reduce Motion. Decorative: wrap a
 * group in `SkeletonGroup` so VoiceOver says "Loading" once instead of once per shape.
 */
export function Skeleton({
  width = '100%',
  height = 16,
  radius = 'row',
  circle = false,
  style,
}: SkeletonProps) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(opacity);
    if (reduced) {
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(
      withTiming(DIM, {
        ...daylightTimingConfig('standard'),
        duration: daylightDuration.shimmer / 2,
      }),
      -1,
      true,
    );
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      importantForAccessibility="no"
      accessibilityElementsHidden
      style={[
        {
          width: circle ? height : width,
          height,
          borderRadius: circle ? height / 2 : daylight.radii[radius],
          backgroundColor: daylight.colors.track,
        },
        animated,
        style,
      ]}
    />
  );
}

export type SkeletonGroupProps = {
  /** Spoken once for the whole group. */
  accessibilityLabel?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function SkeletonGroup({
  accessibilityLabel = 'Loading',
  children,
  style,
  testID,
}: SkeletonGroupProps) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: true }}
      testID={testID}
      style={style}
    >
      {children}
    </View>
  );
}
