import React, { useEffect } from 'react';
import {} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { withMove } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type ChipRole = 'button' | 'radio' | 'checkbox' | 'tab';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  /** Use "radio" for one-of-many (AM/PM, dates) and "checkbox" for many-of-many. */
  role?: ChipRole;
  accessibilityLabel?: string;
  /** 36 high with a 4 pt touch margin top and bottom, for rows of chips in a sheet. */
  compact?: boolean;
  testID?: string;
};

/** A rounded pill. Selected is an ink fill. 40 high with a 44 pt touch area. */
export function Chip({
  label,
  selected = false,
  onPress,
  disabled = false,
  role = 'button',
  accessibilityLabel,
  compact = false,
  testID,
}: ChipProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes, spacing } = daylight;
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!selected || reduced) return;
    scale.value = 0.94;
    scale.value = withMove(1, 'snappy', false);
  }, [selected, reduced, scale]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const checkedRole = role === 'radio' || role === 'checkbox';

  return (
    <Animated.View style={animated}>
      <DayPressable
        accessibilityRole={role}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={checkedRole ? { checked: selected, disabled } : { selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        hitSlop={compact ? { top: 4, bottom: 4 } : { top: 2, bottom: 2 }}
        testID={testID}
        style={({ pressed }) => ({
          minHeight: compact ? 36 : sizes.chip,
          minWidth: sizes.minTouchTarget,
          paddingHorizontal: spacing.md,
          borderRadius: radii.chip,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? colors.ink : colors.surface,
          borderColor: selected ? colors.ink : colors.border,
          opacity: disabled ? 0.5 : pressed ? 0.86 : 1,
        })}
      >
        <DayText variant="label" color={selected ? 'onInk' : 'textPrimary'}>
          {label}
        </DayText>
      </DayPressable>
    </Animated.View>
  );
}
