import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { withFade, withMove } from '../motion/animation';
import { daylightHaptics } from '../motion/haptics';
import { useReducedMotion } from '../motion/hooks';
import { daylightCompletion } from '../motion/tokens';

export type CompletionCircleProps = {
  done: boolean;
  /** Ring color while empty: priority rows use the strong accent. */
  priority?: boolean;
  /** The one lifted row: a strong-accent ring with a soft halo. All circles stay on one line. */
  emphasis?: boolean;
  /** Tapping completes. Omit when the item cannot be un-completed: a done circle is then inert. */
  onToggle?: () => void;
  /** Completion is in progress (loading the item or saving). Shows a small spinner, ignores taps. */
  pending?: boolean;
  accessibilityLabel: string;
  testID?: string;
};

/**
 * The 26 pt completion circle inside a 44 pt hit area. Frame by frame (motion board): press
 * scales to .92 over 150 ms with a light haptic; the green fill grows from the center on the
 * snappy spring; the check comes in with a small overshoot. The success haptic is the caller's,
 * played when the completion is confirmed.
 * Under Reduce Motion each step is a 150 ms fade and nothing scales.
 */
export function CompletionCircle({
  done,
  priority = false,
  emphasis = false,
  onToggle,
  pending = false,
  accessibilityLabel,
  testID,
}: CompletionCircleProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  const reduced = useReducedMotion();
  const press = useSharedValue(1);
  const fill = useSharedValue(done ? 1 : 0);
  const check = useSharedValue(done ? 1 : 0);
  const previous = useRef(done);
  useEffect(() => {
    if (previous.current === done) return;
    previous.current = done;
    fill.value = reduced
      ? withFade(done ? 1 : 0, 'quick', true)
      : withMove(done ? 1 : 0, 'snappy', false);
    check.value = withFade(done ? 1 : 0, 'quick', reduced);
  }, [done, reduced, fill, check]);

  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: reduced ? 1 : 0.4 + 0.6 * fill.value }],
  }));
  const checkStyle = useAnimatedStyle(() => ({
    opacity: check.value,
    transform: [{ scale: reduced ? 1 : daylightCompletion.startScale + 0.2 * check.value }],
  }));

  const inert = !onToggle || done || pending;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: done, disabled: inert, busy: pending }}
      disabled={inert}
      onPressIn={() => {
        if (!reduced) press.value = withMove(daylightCompletion.pressScale, 'snappy', false);
      }}
      onPressOut={() => {
        press.value = withMove(1, 'snappy', reduced);
      }}
      onPress={() => {
        // The light tap is immediate. The success haptic belongs to whoever confirms the
        // completion (a row only completes once the server says so).
        daylightHaptics.lightImpact();
        onToggle?.();
      }}
      testID={testID}
      style={{
        width: sizes.circleHit,
        height: sizes.circleHit,
        marginLeft: -9,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {emphasis && !done ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="completion-halo"
          style={{
            position: 'absolute',
            width: sizes.circle + 14,
            height: sizes.circle + 14,
            borderRadius: (sizes.circle + 14) / 2,
            backgroundColor: colors.accentSoft,
          }}
        />
      ) : null}
      <Animated.View
        style={[
          {
            width: sizes.circle,
            height: sizes.circle,
            borderRadius: sizes.circle / 2,
            borderWidth: sizes.circleBorder,
            borderColor: done
              ? colors.success
              : priority || emphasis
                ? colors.accentStrong
                : colors.circleRing,
            alignItems: 'center',
            justifyContent: 'center',
          },
          ringStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: -sizes.circleBorder,
              left: -sizes.circleBorder,
              right: -sizes.circleBorder,
              bottom: -sizes.circleBorder,
              borderRadius: sizes.circle / 2,
              backgroundColor: colors.success,
            },
            fillStyle,
          ]}
        />
        {pending ? (
          <ActivityIndicator size="small" color={colors.accentStrong} testID="completion-pending" />
        ) : null}
        <Animated.View style={checkStyle}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon name="check" size={16} strokeWidth={3} color="onSuccess" />
          </View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
