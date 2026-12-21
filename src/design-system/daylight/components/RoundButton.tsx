import React, { type Ref } from 'react';
import type { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import type { DaylightIconName } from '../icons';
import { DayPressable } from './DayPressable';
import { Icon } from '../icons';

export type RoundButtonProps = {
  icon: DaylightIconName;
  /** The spoken name, for example "Back from Profile". */
  accessibilityLabel: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Outlined (Back on a page) or a soft grey fill (Close on a sheet). */
  tone?: 'outlined' | 'soft';
  /** Reaches the button, so a screen can restore focus. */
  pressableRef?: Ref<View>;
  testID?: string;
};

/** The round 44 pt Back and Close button of the Pro pages and sheets. */
export function RoundButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled,
  tone = 'outlined',
  pressableRef,
  testID,
}: RoundButtonProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  return (
    <DayPressable
      ref={pressableRef}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        width: sizes.minTouchTarget,
        height: sizes.minTouchTarget,
        borderRadius: sizes.minTouchTarget / 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: tone === 'outlined' ? 1 : 0,
        borderColor: colors.border,
        backgroundColor: tone === 'outlined' ? colors.surface : colors.surfaceMuted,
        opacity: pressed ? 0.7 : disabled ? 0.45 : 1,
      })}
    >
      <Icon name={icon} size={20} color="ink" />
    </DayPressable>
  );
}
