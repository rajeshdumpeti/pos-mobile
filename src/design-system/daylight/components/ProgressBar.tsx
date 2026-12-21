import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { withMove } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import type { DaylightColorToken } from '../tokens';

export type ProgressBarProps = {
  /** Progress from 0 to 1. The screen computes it; the bar only draws it. */
  value: number;
  /** What the bar measures, spoken by VoiceOver, for example "Score". */
  accessibilityLabel: string;
  /** For example "25 percent". Defaults to the rounded percent. */
  valueText?: string;
  color?: DaylightColorToken;
  height?: number;
  testID?: string;
};

/** A thin track with a rounded fill. The fill grows on the soft spring unless Reduce Motion is on. */
export function ProgressBar({
  value,
  accessibilityLabel,
  valueText,
  color = 'accent',
  height = 10,
  testID,
}: ProgressBarProps) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.value = withMove(clamped, 'soft', reduced);
  }, [clamped, reduced, progress]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  const percent = Math.round(clamped * 100);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min: 0,
        max: 100,
        now: percent,
        text: valueText ?? `${percent} percent`,
      }}
      testID={testID}
      style={{
        height,
        borderRadius: height / 2,
        overflow: 'hidden',
        backgroundColor: daylight.colors.track,
      }}
    >
      <Animated.View
        testID="progress-bar-fill"
        style={[
          { height, borderRadius: height / 2, backgroundColor: daylight.colors[color] },
          fill,
        ]}
      />
    </View>
  );
}
