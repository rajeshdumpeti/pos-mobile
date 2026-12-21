import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type CheckRowProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  testID?: string;
};

/** A labelled checkbox row: an ink square with a check when on. Spoken as a checkbox. */
export function CheckRow({ label, checked, onChange, disabled, testID }: CheckRowProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  return (
    <DayPressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      testID={testID}
      style={{
        minHeight: sizes.minTouchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 8,
          borderWidth: 2,
          alignItems: 'center',
          justifyContent: 'center',
          borderColor: checked ? colors.ink : colors.circleRing,
          backgroundColor: checked ? colors.ink : 'transparent',
        }}
      >
        {checked ? <Icon name="check" size={14} color="onInk" /> : null}
      </View>
      <DayText variant="body">{label}</DayText>
    </DayPressable>
  );
}
