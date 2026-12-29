import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthProblem } from '../components/AuthProblem';
import { AuthScaffold } from '../components/AuthScaffold';
import { LegalBoundary, useConsent } from '../components/LegalBoundary';
import { NewPasswordFields } from '../components/NewPasswordFields';
import { useShake } from '../components/Shake';
import {
  isCommonPassword,
  useAuthSubmissionIntent,
  type AuthFailure,
  type AuthSubmissionHandler,
} from '../domain';
import {
  ControlledEmailField,
  ControlledTextField,
  createAccountSchema,
  type CreateAccountFormValues,
  type CreateAccountIntent,
} from '../forms';
import { useRegistrationController, useRetryPause, type RegistrationPolicy } from '../integration';

export function CreateAccountScreen({
  onSubmitIntent,
  policy,
  policyFailure,
  onRetryPolicy,
  submitting = false,
  failure,
  wait,
}: {
  onSubmitIntent?: AuthSubmissionHandler<CreateAccountIntent>;
  policy?: RegistrationPolicy;
  policyFailure?: boolean;
  onRetryPolicy?: () => void;
  submitting?: boolean;
  failure?: AuthFailure;
  wait?: number;
}) {
  const router = useRouter();
  const form = useForm<CreateAccountFormValues>({
    resolver: zodResolver(createAccountSchema),
    mode: 'onTouched',
    defaultValues: { displayName: '', email: '', password: '', confirmPassword: '' },
  });
  const consent = useConsent(policy);
  const submit = useAuthSubmissionIntent(onSubmitIntent);
  const common = isCommonPassword(failure) ? failure : undefined;
  const { count, shake } = useShake(common);
  const forget = () => {
    form.resetField('password');
    form.resetField('confirmPassword');
  };
  useEffect(
    () => () => {
      form.resetField('password');
      form.resetField('confirmPassword');
    },
    [form],
  );
  const send = () =>
    void form.handleSubmit(
      async ({ displayName, email, password }) => {
        if (!consent.check()) return;
        if (await submit({ displayName, email, password })) forget();
      },
      () => {
        shake();
        consent.check();
      },
    )();
  return (
    <AuthScaffold
      sun={0.25}
      title="Create account"
      subtitle="Start building a life with more intention."
      footer={
        <AuthAction
          label="Already have an account? Sign in"
          variant="text"
          disabled={submitting}
          onPress={() => router.replace(routes.auth.signIn)}
        />
      }
    >
      <AuthProblem failure={common ? undefined : failure} wait={wait} onRetry={send} />
      <AuthCard shake={count}>
        <ControlledTextField
          control={form.control}
          name="displayName"
          label="Full name"
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.setFocus('email')}
        />
        <ControlledEmailField
          control={form.control}
          name="email"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.setFocus('password')}
        />
        <NewPasswordFields
          control={form.control}
          refusal={common}
          onNext={() => form.setFocus('confirmPassword')}
        />
      </AuthCard>
      <LegalBoundary
        policy={policy}
        failed={policyFailure}
        onRetry={onRetryPolicy}
        consent={consent.fields}
        disabled={submitting}
      />
      <Appear order={3}>
        <AuthAction
          label="Create account"
          loading={submitting}
          loadingLabel="Creating your account"
          disabled={!policy || Boolean(wait)}
          onPress={send}
        />
      </Appear>
    </AuthScaffold>
  );
}

export function ConnectedCreateAccountScreen() {
  const router = useRouter();
  const [policyRevision, setPolicyRevision] = useState(0);
  const controller = useRegistrationController({
    onSuccess: () => router.push(routes.auth.verifyEmail),
    onPolicyChanged: () => setPolicyRevision((value) => value + 1),
  });
  return (
    <CreateAccountScreen
      key={policyRevision}
      policy={controller.policyQuery.data}
      policyFailure={controller.policyQuery.isError}
      onRetryPolicy={() => void controller.policyQuery.refetch()}
      onSubmitIntent={controller.submit}
      submitting={controller.isSubmitting}
      failure={controller.failure}
      wait={useRetryPause(controller.failure)}
    />
  );
}
