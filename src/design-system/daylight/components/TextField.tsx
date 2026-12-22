import React, { useEffect, useState, type ReactNode, type Ref } from 'react';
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
  /** A quiet line under the field when there is no error, for example "cm · Optional". */
  hint?: string;
  /** A control inside the field at the right, for example the show/hide password switch. */
  trailingAccessory?: ReactNode;
  /** Said and shown before the error, for example "Error: ". Default none. */
  errorPrefix?: string;
  /** The New item field: radius 18 and a strong-accent focus ring instead of the sunrise accent. */
  formField?: boolean;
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
  trailingAccessory,
  errorPrefix = '',
  formField = false,
  hint,
  ...inputProps
}: TextFieldProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const [focused, setFocused] = useState(false);
  const invalid = Boolean(error);
  const ring = invalid
    ? colors.danger
    : focused
      ? formField
        ? colors.accentStrong
        : colors.accent
      : colors.fieldBorder;
  const thick = invalid || focused;

  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility?.(`${errorPrefix}${error}`);
  }, [error, errorPrefix]);

  return (
    <View style={[{ gap: 6 }, style]}>
      <DayText variant="buttonCompact" color="textSecondary">
        {label}
      </DayText>
      <View style={{ position: 'relative' }}>
        <TextInput
          {...inputProps}
          ref={inputRef}
          editable={editable}
          accessibilityLabel={label}
          accessibilityHint={error ?? inputProps.accessibilityHint ?? hint}
          keyboardAppearance={daylight.mode}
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
              borderRadius: formField ? 18 : radii.field,
              borderWidth: thick ? 2 : 1,
              borderColor: ring,
              // One point less padding while the border is 2 pt keeps the text from shifting.
              paddingLeft: thick ? spacing.md - 1 : spacing.md,
              paddingRight: trailingAccessory ? 54 : thick ? spacing.md - 1 : spacing.md,
              paddingVertical: thick ? 0 : 1,
              backgroundColor: colors.surface,
              color: colors.textPrimary,
              opacity: editable ? 1 : 0.6,
            },
          ]}
        />
        {trailingAccessory ? (
          <View
            style={{ position: 'absolute', right: 6, top: 0, bottom: 0, justifyContent: 'center' }}
          >
            {trailingAccessory}
          </View>
        ) : null}
      </View>
      {!error && hint ? (
        <DayText variant="caption" color="textTertiary">
          {hint}
        </DayText>
      ) : null}
      {error ? (
        <View
          accessible
          accessibilityRole="alert"
          accessibilityLabel={`${errorPrefix}${error}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Icon name="alert" size={16} strokeWidth={2} color="danger" />
          <DayText variant="buttonCompact" color="danger" style={{ flexShrink: 1 }}>
            {`${errorPrefix}${error}`}
          </DayText>
        </View>
      ) : null}
    </View>
  );
}
