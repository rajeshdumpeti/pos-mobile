import React, { useState } from 'react';
import { TextInput as NativeTextInput, View, StyleSheet, useWindowDimensions } from 'react-native';
import { DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

export function CodeEntry({
  value,
  onChangeText,
  onBlur,
  error,
  ref,
}: {
  value?: string;
  onChangeText?: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  ref?: React.Ref<NativeTextInput>;
}) {
  const { daylight } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [localCode, setLocalCode] = useState('');
  const code = value ?? localCode;
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <DayText variant="buttonCompact" color="textSecondary">
        Code
      </DayText>
      <View>
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: 8 }}
        >
          {Array.from({ length: 6 }, (_, index) => (
            <View
              key={index}
              testID={`code-cell-${index}`}
              style={{
                flex: 1,
                minHeight: 58 * Math.max(1, fontScale),
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: daylight.radii.field,
                borderWidth: error || (focused && index === Math.min(code.length, 5)) ? 2 : 1,
                borderColor: error
                  ? daylight.colors.danger
                  : focused && index === Math.min(code.length, 5)
                    ? daylight.colors.accent
                    : daylight.colors.fieldBorder,
                backgroundColor: daylight.colors.surface,
              }}
            >
              <DayText variant="title" color={code[index] ? 'textPrimary' : 'textTertiary'}>
                {code[index] ?? ''}
              </DayText>
            </View>
          ))}
        </View>
        <NativeTextInput
          ref={ref}
          accessibilityLabel="Six-digit verification code"
          accessibilityHint="Enter six digits. You can paste a code or delete digits."
          accessibilityValue={{ text: `${code.length} of 6 digits entered` }}
          value={code}
          aria-invalid={Boolean(error)}
          onChangeText={(nextValue) => {
            const digits = nextValue.replace(/[^0-9]/g, '').slice(0, 6);
            setLocalCode(digits);
            onChangeText?.(digits);
          }}
          keyboardAppearance={daylight.mode}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoCorrect={false}
          caretHidden
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          style={[
            StyleSheet.absoluteFill,
            {
              color: 'transparent',
              backgroundColor: 'transparent',
              fontSize: 16,
            },
          ]}
        />
      </View>
      {error ? (
        <View
          accessible
          accessibilityRole="alert"
          accessibilityLabel={error}
          style={{ flexDirection: 'row', gap: 6 }}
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
