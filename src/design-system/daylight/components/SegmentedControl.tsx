import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type SegmentedOption<K extends string> = {
  key: K;
  /** The visible word, for example "All". */
  label: string;
  /** The spoken name, for example "All notifications". */
  accessibilityLabel?: string;
};

export type SegmentedControlProps<K extends string> = {
  options: readonly SegmentedOption<K>[];
  selectedKey: K;
  onSelect: (key: K) => void;
  disabled?: boolean;
  testID?: string;
};

/** The Pro filter control: a soft grey track and a white pill under the selected tab. */
export function SegmentedControl<K extends string>({
  options,
  selectedKey,
  onSelect,
  disabled,
  testID,
}: SegmentedControlProps<K>) {
  const { daylight } = useTheme();
  const { colors, radii, sizes } = daylight;
  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      style={{
        flexDirection: 'row',
        padding: 4,
        borderRadius: radii.chip,
        backgroundColor: colors.surfaceMuted,
      }}
    >
      {options.map((option) => {
        const selected = option.key === selectedKey;
        return (
          <DayPressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected, disabled: Boolean(disabled) }}
            disabled={disabled}
            onPress={() => onSelect(option.key)}
            style={{
              flex: 1,
              minHeight: sizes.minTouchTarget,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radii.chip,
              backgroundColor: selected ? colors.surface : 'transparent',
            }}
          >
            <DayText variant="label" color={selected ? 'ink' : 'textSecondary'}>
              {option.label}
            </DayText>
          </DayPressable>
        );
      })}
    </View>
  );
}
