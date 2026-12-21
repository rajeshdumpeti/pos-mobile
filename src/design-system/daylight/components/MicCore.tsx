import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { useReducedMotion } from '../motion/hooks';
import { daylightPulse } from '../motion/tokens';
import { Icon } from '../icons';

export type MicCoreProps = {
  /** Diameter of the core. Default 84. */
  size?: number;
  /** Rings and breathing run only while listening. */
  active?: boolean;
  testID?: string;
};

function Ring({ size, delay, active }: { size: number; delay: number; active: boolean }) {
  const { daylight } = useTheme();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!active) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withSequence(
        withTiming(0, { duration: delay }),
        withTiming(1, { duration: daylightPulse.ringLoop, easing: Easing.out(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(progress);
  }, [active, delay, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: active ? 0.35 * (1 - progress.value) : 0,
    transform: [{ scale: 1 + progress.value * 0.7 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: daylight.colors.accent,
        },
        style,
      ]}
    />
  );
}

/**
 * The Voice listening mark: an orange core with a mic that breathes (1 to 1.08) and rings that
 * ripple out every 1.6 s. Under Reduce Motion it holds still with no rings. Decorative.
 */
export function MicCore({ size = 84, active = true, testID = 'mic-core' }: MicCoreProps) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const moving = active && !reduced;
  const breath = useSharedValue(1);
  useEffect(() => {
    if (!moving) {
      cancelAnimation(breath);
      breath.value = 1;
      return;
    }
    breath.value = withRepeat(
      withSequence(
        withTiming(daylightPulse.micBreath, { duration: 800 }),
        withTiming(1, { duration: 800 }),
      ),
      -1,
    );
    return () => cancelAnimation(breath);
  }, [moving, breath]);
  const core = useAnimatedStyle(() => ({ transform: [{ scale: breath.value }] }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      style={{
        width: size * 1.8,
        height: size * 1.8,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {moving ? (
        <>
          <Ring size={size} delay={0} active />
          <Ring size={size} delay={daylightPulse.ringLoop / 2} active />
        </>
      ) : null}
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: daylight.colors.accent,
          },
          core,
        ]}
      >
        <Icon name="mic" size={size * 0.42} color="onAccent" />
      </Animated.View>
    </View>
  );
}
