import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Banner } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthProblem } from '../components/AuthProblem';
import { AuthScaffold } from '../components/AuthScaffold';
import { ForgotLink } from '../components/ForgotLink';
import { GoogleAction } from '../components/GoogleAction';
import { GoogleProblem, type GoogleChoice } from '../components/GoogleProblem';
import { useShake } from '../components/Shake';
import {
  isRefusedPassword,
  useAuthSubmissionIntent,
  type AuthFailure,
  type AuthSubmissionHandler,
} from '../domain';
import {
  ControlledEmailField,
  ControlledPasswordField,
  signInSchema,
  type SignInFormValues,
} from '../forms';
import {
  googleStepRoutes,
  useAuthenticationCapabilities,
  useGoogle,
  useRetryPause,
  useSignInController,
  type SignInNotice,
} from '../integration';

const notices: Record<SignInNotice, { variant: 'success' | 'notice'; message: string }> = {
  verified: { variant: 'success', message: 'Email confirmed. Now sign in with your new password.' },
  alreadyRegistered: {
    variant: 'notice',
    message: 'You already have an account with this email. Sign in with your password.',
  },
};

export function SignInScreen({
  onSubmitIntent,
  notice,
  submitting = false,
  failure,
  wait,
  google,
}: {
  onSubmitIntent?: AuthSubmissionHandler<SignInFormValues>;
  /** What the email code ended with. */
  notice?: SignInNotice;
  submitting?: boolean;
  failure?: AuthFailure;
  /** Seconds until the next try is allowed. */
  wait?: number;
  google?: GoogleChoice;
}) {
  const router = useRouter();
  const form = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const submit = useAuthSubmissionIntent(onSubmitIntent);
  const refused = isRefusedPassword(failure) ? failure : undefined;
  const { count, shake } = useShake(refused);
  // Only a wrong password is typed again. Without internet everything stays where it is.
  useEffect(() => {
    if (!refused) return;
    form.resetField('password');
    form.setFocus('password');
  }, [form, refused]);
  const send = () =>
    void form.handleSubmit(async (values) => {
      if (await submit(values)) form.resetField('password');
    }, shake)();
  const busy = submitting || Boolean(google?.busy);
  const asksGoogle = google && (google.closed || google.failure);
  return (
    <AuthScaffold
      sun={0.45}
      title="Sign in"
      subtitle="Good to see you. Your day is waiting."
      footer={
        <AuthAction
          label="New to POS? Create account"
          variant="text"
          disabled={busy}
          onPress={() => router.push(routes.auth.createAccount)}
        />
      }
    >
      {asksGoogle ? (
        <GoogleProblem google={google} />
      ) : failure ? (
        <AuthProblem failure={failure} wait={wait} onRetry={send} />
      ) : notice ? (
        <Banner alert {...notices[notice]} />
      ) : null}
      <AuthCard shake={count}>
        <ControlledEmailField
          control={form.control}
          name="email"
          editable={!submitting}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.setFocus('password')}
        />
        <View>
          <ControlledPasswordField
            control={form.control}
            name="password"
            label="Password"
            autoComplete="current-password"
            textContentType="password"
            editable={!submitting}
            returnKeyType="go"
            onSubmitEditing={send}
          />
          <ForgotLink disabled={busy} />
        </View>
      </AuthCard>
      <Appear order={2} style={{ gap: 16 }}>
        <AuthAction
          label="Sign in"
          loading={submitting}
          loadingLabel="Signing in"
          disabled={Boolean(wait) || Boolean(google?.busy)}
          onPress={send}
        />
        {google?.available ? (
          <GoogleAction
            loading={google.busy}
            disabled={submitting}
            onPress={() => void google.choose()}
          />
        ) : null}
      </Appear>
    </AuthScaffold>
  );
}

export function ConnectedSignInScreen() {
  const { registration } = useAuthenticationCapabilities();
  const [notice] = useState(registration.takeSignInNotice);
  const router = useRouter();
  const onSignedIn = () => router.replace(routes.app.index);
  const controller = useSignInController({
    onAuthenticated: onSignedIn,
    onVerificationRequired: () => router.replace(routes.auth.verifyEmail),
  });
  const google = useGoogle({
    onStep: (step) => router.push(googleStepRoutes[step]),
    onSignedIn,
  });
  return (
    <SignInScreen
      notice={notice}
      onSubmitIntent={controller.submit}
      submitting={controller.isSubmitting}
      failure={controller.failure}
      wait={useRetryPause(controller.failure)}
      google={google}
    />
  );
}
