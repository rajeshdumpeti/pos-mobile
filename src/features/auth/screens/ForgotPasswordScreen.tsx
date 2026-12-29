import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthProblem } from '../components/AuthProblem';
import { AuthScaffold } from '../components/AuthScaffold';
import { useShake } from '../components/Shake';
import { useAuthSubmissionIntent, type AuthFailure, type AuthSubmissionHandler } from '../domain';
import {
  ControlledEmailField,
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '../forms';
import { useForgotPasswordController, useRetryPause } from '../integration';

export function ForgotPasswordScreen({
  onSubmitIntent,
  submitting = false,
  failure,
  wait,
}: {
  onSubmitIntent?: AuthSubmissionHandler<ForgotPasswordFormValues>;
  submitting?: boolean;
  failure?: AuthFailure;
  wait?: number;
}) {
  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });
  const submit = useAuthSubmissionIntent(onSubmitIntent);
  const { count, shake } = useShake();
  const send = () =>
    void form.handleSubmit(async (values) => {
      if (await submit(values)) form.reset();
    }, shake)();
  return (
    <AuthScaffold
      modal
      sun={0.3}
      title="Forgot your password?"
      subtitle="It happens. We’ll email you a link to choose a new one."
    >
      <AuthProblem failure={failure} wait={wait} onRetry={send} />
      <AuthCard shake={count}>
        <ControlledEmailField
          control={form.control}
          name="email"
          editable={!submitting}
          returnKeyType="send"
          onSubmitEditing={send}
        />
      </AuthCard>
      <Appear order={2}>
        <AuthAction
          label="Email me a link"
          loading={submitting}
          loadingLabel="Sending"
          disabled={Boolean(wait)}
          onPress={send}
        />
      </Appear>
    </AuthScaffold>
  );
}

export function ConnectedForgotPasswordScreen() {
  const router = useRouter();
  const controller = useForgotPasswordController({
    onAccepted: () => router.replace(routes.auth.resetLinkSent),
  });
  return (
    <ForgotPasswordScreen
      onSubmitIntent={controller.submit}
      submitting={controller.isSubmitting}
      failure={controller.failure}
      wait={useRetryPause(controller.failure)}
    />
  );
}
