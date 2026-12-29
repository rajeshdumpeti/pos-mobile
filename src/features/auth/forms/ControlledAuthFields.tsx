import React from 'react';
import { Control, Controller, FieldPath, FieldValues } from 'react-hook-form';

import { TextField } from '@/design-system/daylight';

import { EmailField, PasswordField, type AuthTextFieldProps } from '../components/AuthFields';
import { CodeEntry } from '../components/CodeEntry';

type ControlledFieldProps<TValues extends FieldValues> = {
  control: Control<TValues>;
  name: FieldPath<TValues>;
};

export function ControlledTextField<TValues extends FieldValues>({
  control,
  name,
  label,
  ...props
}: ControlledFieldProps<TValues> &
  Omit<AuthTextFieldProps, 'value' | 'onChangeText' | 'onBlur' | 'error'>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          {...props}
          inputRef={field.ref}
          label={label}
          accessibilityLabel={label}
          accessibilityHint="Required"
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function ControlledEmailField<TValues extends FieldValues>({
  control,
  name,
  ...props
}: ControlledFieldProps<TValues> &
  Omit<AuthTextFieldProps, 'value' | 'onChangeText' | 'onBlur' | 'error' | 'label'>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <EmailField
          {...props}
          ref={field.ref}
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          accessibilityLabel="Email"
          accessibilityHint="Required"
        />
      )}
    />
  );
}

export function ControlledPasswordField<TValues extends FieldValues>({
  control,
  name,
  label,
  ...props
}: ControlledFieldProps<TValues> &
  Omit<AuthTextFieldProps, 'value' | 'onChangeText' | 'onBlur' | 'error'>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <PasswordField
          {...props}
          ref={field.ref}
          label={label}
          accessibilityLabel={label}
          accessibilityHint="Required"
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function ControlledCodeEntry<TValues extends FieldValues>({
  control,
  name,
  refused,
}: ControlledFieldProps<TValues> & {
  /** What the server said about the last code. */
  refused?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <CodeEntry
          ref={field.ref}
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message ?? refused}
        />
      )}
    />
  );
}
