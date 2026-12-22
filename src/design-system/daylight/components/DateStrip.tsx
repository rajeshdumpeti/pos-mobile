import React from 'react';
import { View, useWindowDimensions } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type DateStripDay = {
  key: string;
  /** Short weekday, for example "Wed". Shown in capitals. */
  weekday: string;
  /** Day of the month, for example "16". */
  day: string;
  /** An accent dot under the day when it has plan items. */
  hasItems?: boolean;
  /** Spoken name, for example "Thursday, December 17, 3 items". */
  accessibilityLabel: string;
};

export type DateStripProps = {
  days: readonly DateStripDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  /** Dims and ignores the arrow, for example at the first date Plan accepts. */
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  testID?: string;
};

/** Plan's week strip: arrows at both ends around a week of days, the selected one filled ink. */
export function DateStrip({
  days,
  selectedKey,
  onSelect,
  onPrevious,
  onNext,
  previousDisabled = false,
  nextDisabled = false,
  previousLabel = 'Previous day',
  nextLabel = 'Next day',
  testID,
}: DateStripProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  const { fontScale } = useWindowDimensions();
  // Big text needs wider cells: show the whole week up to 1.3x, three days up to 2x, then the chosen day.
  const reach = fontScale <= 2 ? 1 : 0;
  const at = Math.max(
    0,
    days.findIndex((day) => day.key === selectedKey),
  );
  const shown = fontScale <= 1.3 ? days : days.slice(Math.max(0, at - reach), at + reach + 1);
  const arrow = {
    // A full week needs the room: narrower arrows, still 44 high.
    width: shown.length > 5 ? 32 : sizes.minTouchTarget,
    height: sizes.minTouchTarget,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  return (
    <View
      testID={testID}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={previousLabel}
        accessibilityState={{ disabled: previousDisabled }}
        disabled={previousDisabled}
        onPress={onPrevious}
        style={[arrow, previousDisabled ? { opacity: 0.4 } : null]}
      >
        <Icon name="back" size={20} color="textSecondary" />
      </DayPressable>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', gap: 2 }}>
        {shown.map((day) => {
          const selected = day.key === selectedKey;
          return (
            <DayPressable
              key={day.key}
              accessibilityRole="button"
              accessibilityLabel={day.accessibilityLabel}
              accessibilityState={{ selected }}
              onPress={() => onSelect(day.key)}
              style={({ pressed }) => ({
                flex: 1,
                minWidth: 0,
                maxWidth: 56,
                minHeight: 56,
                paddingTop: 6,
                paddingBottom: 3,
                paddingHorizontal: 2,
                borderRadius: 20,
                alignItems: 'center',
                backgroundColor: selected ? colors.ink : 'transparent',
                opacity: pressed ? 0.86 : 1,
              })}
            >
              <DayText
                variant="caption"
                numberOfLines={1}
                color={selected ? 'onInk' : 'textSecondary'}
                style={{ fontFamily: daylight.type.tab.fontFamily }}
              >
                {day.weekday}
              </DayText>
              <DayText
                variant="dateNumber"
                numberOfLines={1}
                color={selected ? 'onInk' : 'textPrimary'}
              >
                {day.day}
              </DayText>
              <View
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  marginTop: 1,
                  backgroundColor: day.hasItems ? colors.accent : 'transparent',
                }}
              />
            </DayPressable>
          );
        })}
      </View>
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={nextLabel}
        accessibilityState={{ disabled: nextDisabled }}
        disabled={nextDisabled}
        onPress={onNext}
        style={[arrow, nextDisabled ? { opacity: 0.4 } : null]}
      >
        <Icon name="chev" size={20} color="textSecondary" />
      </DayPressable>
    </View>
  );
}
