import React, { useEffect, useState, type Ref } from 'react';
import {
  AccessibilityInfo,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { DayText } from './DayText';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  /** Shown above the field and spoken as the field's name. */
  label: string;
  /** Message under the field. Turns the border danger-red and is announced. */
  error?: string;
  style?: StyleProp<ViewStyle>;
  /** Reaches the text input, so a screen can focus it. */
  inputRef?: Ref<TextInput>;
};

/**
 * A labelled text field. A 2 pt sunrise ring marks the focused field; an error shows a 2 pt
 * danger ring and the message under the field with an alert icon. The message is also the
 * field's accessibility hint and is announced when it appears.
 */
export function TextField({
  label,
  error,
  style,
  onFocus,
  onBlur,
  editable = true,
  inputRef,
  ...inputProps
}: TextFieldProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const [focused, setFocused] = useState(false);
  const invalid = Boolean(error);
  const ring = invalid ? colors.danger : focused ? colors.accent : colors.border;
  const thick = invalid || focused;

  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility?.(error);
  }, [error]);

  return (
    <View style={[{ gap: 6 }, style]}>
      <DayText variant="buttonCompact" color="textSecondary">
        {label}
      </DayText>
      <TextInput
        {...inputProps}
        ref={inputRef}
        editable={editable}
        accessibilityLabel={label}
        accessibilityHint={error}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        placeholderTextColor={colors.textTertiary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          daylight.type.field,
          {
            minHeight: 54,
            borderRadius: radii.field,
            borderWidth: thick ? 2 : 1,
            borderColor: ring,
            // One point less padding while the border is 2 pt keeps the text from shifting.
            paddingHorizontal: thick ? spacing.md - 1 : spacing.md,
            paddingVertical: thick ? 0 : 1,
            backgroundColor: colors.surface,
            color: colors.textPrimary,
            opacity: editable ? 1 : 0.6,
          },
        ]}
      />
      {error ? (
        <View
          accessible
          accessibilityRole="alert"
          accessibilityLabel={error}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Icon name="alert" size={16} strokeWidth={2} color="danger" />
          <DayText variant="buttonCompact" color="danger" style={{ flexShrink: 1 }}>
            {error}
          </DayText>
        </View>
      ) : null}
    </View>
  );
}
