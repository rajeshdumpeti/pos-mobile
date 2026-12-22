import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type SwitchRowProps = {
  /** The row's words and its spoken name, for example "Set a time". */
  label: string;
  /** A small line under the label, for example "Shown first on Today". Spoken as the hint. */
  caption?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
};

/** A labelled switch row, at least 58 high. Green when on (success), a 52 x 32 switch, spoken as a switch. */
export function SwitchRow({ label, caption, value, onChange, disabled, testID }: SwitchRowProps) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  return (
    <DayPressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={caption}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      testID={testID}
      style={{
        minHeight: 58,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View style={{ flex: 1, gap: 1 }}>
        <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
          {label}
        </DayText>
        {caption ? (
          <DayText variant="support" color="textSecondary">
            {caption}
          </DayText>
        ) : null}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="switch-track"
        style={{
          width: 52,
          height: 32,
          borderRadius: 16,
          padding: 3,
          justifyContent: 'center',
          alignItems: value ? 'flex-end' : 'flex-start',
          backgroundColor: value ? colors.success : colors.circleRing,
        }}
      >
        <View
          style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface }}
        />
      </View>
    </DayPressable>
  );
}
