import React, { useState } from 'react';
import { TextInput as NativeTextInput } from 'react-native';
import { DayPressable, Icon, TextField, type TextFieldProps } from '@/design-system/daylight';

export type AuthTextFieldProps = Omit<TextFieldProps, 'inputRef'> & {
  ref?: React.Ref<NativeTextInput>;
};

type EmailFieldProps = Omit<
  AuthTextFieldProps,
  | 'label'
  | 'secureTextEntry'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'keyboardType'
  | 'autoComplete'
  | 'textContentType'
>;

export function EmailField({ ref, ...props }: EmailFieldProps) {
  return (
    <TextField
      {...props}
      inputRef={ref}
      label="Email"
      autoCapitalize="none"
      autoCorrect={false}
      keyboardType="email-address"
      autoComplete="email"
      textContentType="emailAddress"
      secureTextEntry={false}
    />
  );
}

export function PasswordField({ label, ref, ...props }: AuthTextFieldProps) {
  const [visible, setVisible] = useState(false);
  const disabled = props.editable === false;
  return (
    <TextField
      {...props}
      inputRef={ref}
      label={label}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      trailingAccessory={
        <DayPressable
          accessibilityRole="switch"
          accessibilityLabel={`${label} visibility`}
          accessibilityHint={visible ? 'Turn off to hide password' : 'Turn on to show password'}
          accessibilityState={{ checked: visible, disabled }}
          disabled={disabled}
          onPress={() => setVisible((value) => !value)}
          style={({ pressed }) => ({
            minHeight: 44,
            minWidth: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon
            name={visible ? 'eye' : 'eyeOff'}
            size={20}
            color={visible ? 'accentStrong' : 'textSecondary'}
          />
        </DayPressable>
      }
    />
  );
}
