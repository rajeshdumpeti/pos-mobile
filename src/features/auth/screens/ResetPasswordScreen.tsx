import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthProblem } from '../components/AuthProblem';
import { AuthScaffold } from '../components/AuthScaffold';
import { NewPasswordFields } from '../components/NewPasswordFields';
import { useShake } from '../components/Shake';
import {
  isCommonPassword,
  useAuthSubmissionIntent,
  type AuthFailure,
  type AuthSubmissionHandler,
} from '../domain';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
  type ResetPasswordIntent,
} from '../forms';
import {
  useAuthenticationCapabilities,
  usePasswordResetState,
  useResetPasswordController,
  useRetryPause,
} from '../integration';

export function ResetPasswordScreen({
  link = 'gone',
  onSubmitIntent,
  submitting = false,
  failure,
  wait,
  onClear,
}: {
  /** What is known about the link from the email. */
  link?: 'ready' | 'expired' | 'gone';
  onSubmitIntent?: AuthSubmissionHandler<ResetPasswordIntent>;
  submitting?: boolean;
  failure?: AuthFailure;
  wait?: number;
  onClear?: () => void;
}) {
  const router = useRouter();
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: { password: '', confirmPassword: '' },
  });
  const submit = useAuthSubmissionIntent(onSubmitIntent);
  const common = isCommonPassword(failure) ? failure : undefined;
  const { count, shake } = useShake(common);
  const send = () =>
    void form.handleSubmit(async ({ password }) => {
      if (await submit({ newPassword: password })) form.reset();
    }, shake)();
  if (link !== 'ready')
    return (
      <AuthScaffold
        backFallback={routes.auth.signIn}
        onBack={onClear}
        sun={0.2}
        title={link === 'expired' ? 'This link has expired' : 'This link doesn’t work any more'}
        subtitle={
          link === 'expired'
            ? 'Links work once, for 30 minutes. Your old password still works.'
            : 'Links work once, for 30 minutes. You can always ask for a new one.'
        }
      >
        <Appear order={1} style={{ gap: 16 }}>
          <AuthAction
            label="Email me a new link"
            onPress={() => {
              onClear?.();
              router.replace(routes.auth.forgotPassword);
            }}
          />
          <AuthAction
            variant="text"
            label="Back to sign in"
            onPress={() => {
              onClear?.();
              router.replace(routes.auth.signIn);
            }}
          />
        </Appear>
      </AuthScaffold>
    );
  return (
    <AuthScaffold
      backFallback={routes.auth.signIn}
      onBack={onClear}
      sun={0.65}
      title="Choose a new password"
      subtitle="You’ll be logged out on every phone and sign in with the new one."
    >
      <AuthProblem failure={common ? undefined : failure} wait={wait} onRetry={send} />
      <AuthCard shake={count}>
        <NewPasswordFields
          control={form.control}
          label="New password"
          refusal={common}
          onNext={() => form.setFocus('confirmPassword')}
        />
      </AuthCard>
      <Appear order={2}>
        <AuthAction
          label="Save new password"
          loading={submitting}
          loadingLabel="Saving"
          disabled={Boolean(wait)}
          onPress={send}
        />
      </Appear>
    </AuthScaffold>
  );
}

export function ConnectedResetPasswordScreen() {
  const router = useRouter();
  const state = usePasswordResetState();
  const { passwordRecovery } = useAuthenticationCapabilities();
  const controller = useResetPasswordController({
    onSuccess: () => router.replace(routes.auth.passwordUpdated),
  });
  return (
    <ResetPasswordScreen
      link={
        state === 'ready' || state === 'submitting'
          ? 'ready'
          : state === 'expired'
            ? 'expired'
            : 'gone'
      }
      onSubmitIntent={controller.submit}
      submitting={controller.isSubmitting}
      failure={controller.failure}
      wait={useRetryPause(controller.failure)}
      onClear={passwordRecovery.clear}
    />
  );
}
