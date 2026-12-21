import React, { type ReactNode } from 'react';
import { View } from 'react-native';

import { BottomSheet } from '@/design-system/components/BottomSheet';
import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { Button } from './Button';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type DateTimePickerSheetProps = {
  visible: boolean;
  /** For example "Choose Plan date". */
  title: string;
  closeLabel?: string;
  onClose: () => void;
  /** The outcome-naming button, for example "Show Thursday, Dec 17". */
  confirmLabel: string;
  onConfirm: () => void;
  /** Replaces the spoken name of the confirm button, for example "Done". */
  confirmAccessibilityLabel?: string;
  /** Dims the confirm button, for example while a typed time is not valid. */
  confirmDisabled?: boolean;
  /** Called after the sheet has finished leaving, so the screen can restore focus. */
  onDismissed?: () => void;
  /** The platform's date or time picker. This container only restyles what is around it. */
  children: ReactNode;
  testID?: string;
};

/**
 * The Daylight container around the native date picker: a sheet with a grab handle, title, round
 * close button, the picker, and one ink button that names what happens. The picker itself is
 * the platform one the app already uses, so selection, locale and accessibility stay native.
 */
export function DateTimePickerSheet({
  visible,
  title,
  closeLabel = 'Close',
  onClose,
  confirmLabel,
  onConfirm,
  confirmAccessibilityLabel,
  confirmDisabled,
  onDismissed,
  children,
  testID,
}: DateTimePickerSheetProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
  return (
    <BottomSheet
      visible={visible}
      accessibilityLabel={title}
      onRequestClose={onClose}
      dismissOnBackdrop
      onDismiss={onDismissed}
      testID={testID}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <DayText variant="cardTitle" accessibilityRole="header" style={{ flexShrink: 1 }}>
          {title}
        </DayText>
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={({ pressed }) => ({
            width: sizes.minTouchTarget,
            height: sizes.minTouchTarget,
            borderRadius: sizes.minTouchTarget / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceMuted,
            opacity: pressed ? 0.86 : 1,
          })}
        >
          <Icon name="close" size={20} />
        </DayPressable>
      </View>
      {children}
      <Button
        label={confirmLabel}
        accessibilityLabel={confirmAccessibilityLabel}
        disabled={confirmDisabled}
        onPress={onConfirm}
      />
    </BottomSheet>
  );
}
