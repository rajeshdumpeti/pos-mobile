import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { Icon, type DaylightIconName } from '../icons';
import { withFade, withMove } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { daylightDuration } from '../motion/tokens';
import { DayText } from './DayText';

export type ToastProps = {
  visible: boolean;
  message: string;
  /** One action, for example "View". Undo is not offered because the app has no undo yet. */
  actionLabel?: string;
  onAction?: () => void;
  /** Called after the toast has left, whether it timed out or the action was tapped. */
  onDismiss?: () => void;
  /** How long it stays once in. Default 4000 ms. `null` keeps it up (gallery, tests). */
  duration?: number | null;
  icon?: DaylightIconName;
  /** Distance from the bottom of the parent; sit above the tab bar. */
  bottom?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const RISE = 8;

/**
 * An ink pill above the tab bar: icon, message and at most one action. Rises over 240 ms, stays
 * 4 s, leaves over 240 ms. Announced to VoiceOver. Under Reduce Motion it fades only.
 */
export function Toast({
  visible,
  message,
  actionLabel,
  onAction,
  onDismiss,
  duration = daylightDuration.toastHold,
  icon = 'check',
  bottom = 92,
  style,
  testID,
}: ToastProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes } = daylight;
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const opacity = useSharedValue(0);
  const lift = useSharedValue(RISE);
  const dismissed = useRef(onDismiss);
  dismissed.current = onDismiss;

  useEffect(() => {
    const out = reduced ? daylightDuration.reduced : daylightDuration.standard;
    if (visible) {
      setMounted(true);
      opacity.value = withFade(1, 'standard', reduced);
      lift.value = withMove(0, 'snappy', reduced);
      AccessibilityInfo.announceForAccessibility?.(message);
      if (duration === null) return;
      const hide = setTimeout(() => {
        opacity.value = withFade(0, 'standard', reduced);
        lift.value = withMove(RISE, 'snappy', reduced);
      }, daylightDuration.standard + duration);
      const unmount = setTimeout(
        () => {
          setMounted(false);
          dismissed.current?.();
        },
        daylightDuration.standard + duration + out,
      );
      return () => {
        clearTimeout(hide);
        clearTimeout(unmount);
      };
    }
    opacity.value = withFade(0, 'standard', reduced);
    lift.value = withMove(RISE, 'snappy', reduced);
    const unmount = setTimeout(() => setMounted(false), out);
    return () => clearTimeout(unmount);
    // The message is announced once per appearance, not on every text change.
  }, [visible, duration, reduced]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: lift.value }],
  }));

  if (!mounted) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        { position: 'absolute', left: sizes.tabBarSideInset, right: sizes.tabBarSideInset, bottom },
        animated,
        style,
      ]}
    >
      <View
        accessible={!actionLabel}
        accessibilityRole="alert"
        accessibilityLabel={actionLabel ? undefined : message}
        accessibilityLiveRegion="polite"
        testID={testID}
        style={{
          minHeight: sizes.toast,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingLeft: 10,
          paddingRight: 8,
          borderRadius: radii.coach,
          backgroundColor: colors.ink,
          ...daylight.elevation.float,
        }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accent,
          }}
        >
          <Icon name={icon} size={16} strokeWidth={3} color="onAccent" />
        </View>
        <View style={{ flex: 1 }}>
          <DayText
            variant="buttonCompact"
            color="onInk"
            style={{ fontFamily: daylight.type.label.fontFamily }}
          >
            {message}
          </DayText>
        </View>
        {actionLabel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={() => {
              onAction?.();
            }}
            hitSlop={{ top: 2, bottom: 2 }}
            style={{
              minHeight: sizes.compactButton,
              minWidth: sizes.minTouchTarget,
              paddingHorizontal: 14,
              justifyContent: 'center',
            }}
          >
            <DayText variant="buttonCompact" color="onInkAccent">
              {actionLabel}
            </DayText>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
