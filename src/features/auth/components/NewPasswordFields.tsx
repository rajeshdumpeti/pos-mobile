import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  Controller,
  useFormState,
  useWatch,
  type Control,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import { useTheme } from '@/design-system/theme';
import {
  MISMATCH,
  PASSWORD_MIN,
  charactersOf,
  passwordCountdown,
  passwordMatch,
  type AuthFailure,
} from '../domain';
import { PasswordField } from './AuthFields';

/**
 * A new password, twice. The bar fills up to the real rule while typing, and the second field says
 * at once when it can't match any more.
 */
export function NewPasswordFields<T extends FieldValues & Record<'password', string>>({
  control,
  label = 'Password',
  refusal,
  onNext,
}: {
  control: Control<T>;
  label?: string;
  /** The server knows this password from lists of common ones. */
  refusal?: AuthFailure;
  onNext?: () => void;
}) {
  const [handled, setHandled] = useState<AuthFailure>();
  const refused =
    refusal?.kind === 'operation' && refusal !== handled ? refusal.message : undefined;
  const password = useWatch({ control, name: 'password' as FieldPath<T> }) as string;
  const { submitCount } = useFormState({ control });
  const [typing, setTyping] = useState({ first: false, second: false });
  // The button was tapped: now everything that is missing is said, also in the field with the cursor.
  useEffect(() => setTyping({ first: false, second: false }), [submitCount]);
  const count = charactersOf(password);
  const enough = count >= PASSWORD_MIN;
  return (
    <>
      <Controller
        control={control}
        name={'password' as FieldPath<T>}
        render={({ field, fieldState }) => {
          const problem = refused ?? (typing.first ? undefined : fieldState.error?.message);
          return (
            <PasswordField
              ref={field.ref}
              label={label}
              accessibilityHint="Required"
              autoComplete="new-password"
              textContentType="newPassword"
              value={field.value}
              error={problem}
              success={enough && !problem ? 'Long enough' : undefined}
              hint={passwordCountdown(count)}
              below={<LengthBar count={count} />}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={onNext}
              onChangeText={(value) => {
                setHandled(refusal);
                setTyping((now) => ({ ...now, first: true }));
                field.onChange(value);
              }}
              onBlur={() => {
                setTyping((now) => ({ ...now, first: false }));
                field.onBlur();
              }}
            />
          );
        }}
      />
      <Controller
        control={control}
        name={'confirmPassword' as FieldPath<T>}
        render={({ field, fieldState }) => {
          const finished = !typing.second && (fieldState.isTouched || submitCount > 0);
          const match = passwordMatch(password, field.value, finished);
          return (
            <PasswordField
              ref={field.ref}
              label="Confirm password"
              accessibilityHint="Required"
              autoComplete="new-password"
              textContentType="newPassword"
              value={field.value}
              error={
                match === 'bad'
                  ? MISMATCH
                  : match === 'none' && !typing.second
                    ? fieldState.error?.message
                    : undefined
              }
              success={match === 'good' ? 'They match' : undefined}
              onChangeText={(value) => {
                setTyping((now) => ({ ...now, second: true }));
                field.onChange(value);
              }}
              onBlur={() => {
                setTyping((now) => ({ ...now, second: false }));
                field.onBlur();
              }}
            />
          );
        }}
      />
    </>
  );
}

/** Decorative: the words under it say the same. */
function LengthBar({ count }: { count: number }) {
  const { colors } = useTheme().daylight;
  const full = Math.min(1, count / PASSWORD_MIN);
  return (
    <View
      testID="password-length"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.track }}
    >
      <View
        style={{
          height: 6,
          borderRadius: 3,
          width: `${Math.round(full * 100)}%`,
          backgroundColor: full === 1 ? colors.success : colors.accent,
        }}
      />
    </View>
  );
}
