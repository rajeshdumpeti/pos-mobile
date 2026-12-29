import React, { useEffect, useState, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo,
  TextInput,
  View,
  useWindowDimensions,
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
  /** Something good to say instead of the hint, for example "Long enough". */
  success?: string;
  /** Between the field and the line under it, for example a bar. */
  below?: ReactNode;
  /** A control inside the field at the right, for example the show/hide password switch. */
  trailingAccessory?: ReactNode;
  /** Said and shown before the error, for example "Error: ". Default none. */
  errorPrefix?: string;
  /** The New item field: radius 18 and a strong-accent focus ring instead of the sunrise accent. */
  formField?: boolean;
  /**
   * A title-style field: starts one line high, grows with the text up to this many lines, then
   * scrolls inside. Return closes the keyboard and never adds a line break; pasted line breaks
   * become spaces. Other fields leave this out and are unchanged.
   */
  autoGrow?: number;
  /** Shown at the right of the label, for example a character counter. */
  labelAccessory?: ReactNode;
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
  autoGrow,
  labelAccessory,
  hint,
  success,
  below,
  ...inputProps
}: TextFieldProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();
  const invalid = Boolean(error);
  const ring = invalid
    ? colors.danger
    : focused
      ? formField
        ? colors.accentStrong
        : colors.accent
      : success
        ? colors.success
        : colors.fieldBorder;
  const thick = invalid || focused;

  // Auto-grow is sized by React Native, never by a measurement. Every number here is a constant
  // (or a function of the text-size setting), so nothing can feed back into the layout. The
  // padding makes one line exactly 54 high with the text centred; a 2 pt focus border takes one
  // point of padding back, so the outer size never changes.
  const grown = autoGrow !== undefined;
  const lineHeight = Math.ceil((daylight.type.field.lineHeight ?? 22) * Math.max(1, fontScale));
  const pad = Math.max(11, (52 - lineHeight) / 2);
  const growMax = Math.ceil(lineHeight * (autoGrow ?? 1) + pad * 2 + 2);

  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility?.(`${errorPrefix}${error}`);
  }, [error, errorPrefix]);

  return (
    <View style={[{ gap: 6 }, style]}>
      {labelAccessory ? (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <DayText variant="buttonCompact" color="textSecondary">
            {label}
          </DayText>
          {labelAccessory}
        </View>
      ) : (
        <DayText variant="buttonCompact" color="textSecondary">
          {label}
        </DayText>
      )}
      <View style={{ position: 'relative' }}>
        <TextInput
          {...inputProps}
          {...(grown
            ? {
                multiline: true,
                submitBehavior: 'blurAndSubmit' as const,
                scrollEnabled: true,
                textAlignVertical: 'top' as const,
                onChangeText: (text: string) =>
                  inputProps.onChangeText?.(text.replace(/\r\n|\r|\n/g, ' ')),
              }
            : null)}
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
              ...(grown ? { maxHeight: growMax } : null),
              borderRadius: formField ? 18 : radii.field,
              borderWidth: thick ? 2 : 1,
              borderColor: ring,
              // One point less padding while the border is 2 pt keeps the text from shifting.
              paddingLeft: thick ? spacing.md - 1 : spacing.md,
              paddingRight: trailingAccessory ? 54 : thick ? spacing.md - 1 : spacing.md,
              ...(grown
                ? { paddingTop: thick ? pad - 1 : pad, paddingBottom: thick ? pad - 1 : pad }
                : { paddingVertical: thick ? 0 : 1 }),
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
      {below}
      {!error && success ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="check" size={16} strokeWidth={2.4} color="success" />
          <DayText variant="buttonCompact" color="success" style={{ flexShrink: 1 }}>
            {success}
          </DayText>
        </View>
      ) : null}
      {!error && !success && hint ? (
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
