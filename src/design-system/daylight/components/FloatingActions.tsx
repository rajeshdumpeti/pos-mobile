import React, { useEffect } from 'react';
import type { Ref } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { withMove } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { DayPressable } from './DayPressable';

export type FloatingActionsProps = {
  /** Voice shows only when Voice is available: both flags and the device. */
  showVoice?: boolean;
  /** The Type button shows only when creating is allowed. */
  showAdd?: boolean;
  onVoice?: () => void;
  onAdd?: () => void;
  /** Reaches the Add button, so the screen can restore focus when you come back. */
  addButtonRef?: Ref<View>;
  voiceLabel?: string;
  /** Names what it adds to, for example "Add plan item to Thursday". */
  addLabel?: string;
  /** Distance from the bottom of the parent; sit above the tab bar. Default 96. */
  bottom?: number;
  /** Out of the way while someone reads on. They come back when scrolling up. */
  away?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Voice (accent, mic) and Type (ink, the "T"): two 58 pt round buttons floating above the tab
 * bar. Every tab shows them through `TabScreen`.
 */
export function FloatingActions({
  showVoice = true,
  showAdd = true,
  onVoice,
  onAdd,
  addButtonRef,
  voiceLabel = 'Add by voice',
  addLabel = 'Add plan item',
  bottom = 96,
  away = false,
  style,
  testID,
}: FloatingActionsProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  const reduced = useReducedMotion();
  const gone = useSharedValue(away ? 1 : 0);
  useEffect(() => {
    gone.value = withMove(away ? 1 : 0, 'soft', reduced);
  }, [away, gone, reduced]);
  const slide = useAnimatedStyle(() => ({
    opacity: 1 - gone.value,
    transform: [{ translateY: reduced ? 0 : gone.value * (sizes.round + 40) }],
  }));
  const round = {
    width: sizes.round,
    height: sizes.round,
    borderRadius: sizes.round / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  return (
    <Animated.View
      pointerEvents={away ? 'none' : 'box-none'}
      testID={testID}
      style={[
        { position: 'absolute', right: 20, bottom, flexDirection: 'row', gap: 10 },
        style,
        slide,
      ]}
    >
      {showVoice ? (
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={voiceLabel}
          onPress={onVoice}
          style={({ pressed }) => [
            round,
            { backgroundColor: colors.accent, opacity: pressed ? 0.86 : 1 },
            daylight.elevation.accentGlow,
          ]}
        >
          <Icon name="mic" size={24} strokeWidth={2} color="onAccent" />
        </DayPressable>
      ) : null}
      {showAdd ? (
        <DayPressable
          ref={addButtonRef}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={onAdd}
          style={({ pressed }) => [
            round,
            { backgroundColor: colors.ink, opacity: pressed ? 0.86 : 1 },
            daylight.elevation.float,
          ]}
        >
          <Icon name="type" size={24} strokeWidth={2} color="onInk" />
        </DayPressable>
      ) : null}
    </Animated.View>
  );
}
