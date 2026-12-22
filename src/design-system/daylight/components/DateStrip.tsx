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
  previousLabel?: string;
  nextLabel?: string;
  testID?: string;
};

/** Plan's day strip: previous and next day arrows around five days, the selected one in ink. */
export function DateStrip({
  days,
  selectedKey,
  onSelect,
  onPrevious,
  onNext,
  previousLabel = 'Previous day',
  nextLabel = 'Next day',
  testID,
}: DateStripProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  const { fontScale } = useWindowDimensions();
  // Big text needs wider cells: show five days up to 1.3x, three up to 2x, then the chosen day.
  const reach = fontScale <= 2 ? 1 : 0;
  const at = Math.max(
    0,
    days.findIndex((day) => day.key === selectedKey),
  );
  const shown = fontScale <= 1.3 ? days : days.slice(Math.max(0, at - reach), at + reach + 1);
  const arrow = {
    width: sizes.minTouchTarget,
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
        onPress={onPrevious}
        style={arrow}
      >
        <Icon name="back" size={20} color="textSecondary" />
      </DayPressable>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around' }}>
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
                minWidth: 50,
<<<<<<< HEAD
                minHeight: 56,
                paddingTop: 6,
                paddingBottom: 3,
=======
                minHeight: 64,
                paddingTop: 8,
>>>>>>> origin/develop
                paddingHorizontal: 6,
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
                style={{ fontFamily: daylight.type.tab.fontFamily, letterSpacing: 0.4 }}
              >
                {day.weekday.toUpperCase()}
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
        onPress={onNext}
        style={arrow}
      >
        <Icon name="chev" size={20} color="textSecondary" />
      </DayPressable>
    </View>
  );
}
