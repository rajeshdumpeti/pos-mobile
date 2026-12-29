import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Banner, DayText } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthProblem } from '../components/AuthProblem';
import { AuthScaffold } from '../components/AuthScaffold';
import { useShake } from '../components/Shake';
import {
  clock,
  isWrongCode,
  useAuthSubmissionIntent,
  type AuthFailure,
  type AuthSubmissionHandler,
} from '../domain';
import {
  ControlledCodeEntry,
  ControlledEmailField,
  forgotPasswordSchema,
  verifyEmailSchema,
  type VerifyEmailFormValues,
} from '../forms';
import { useAuthoritativeDeadline, useVerificationController } from '../integration';

export function VerifyEmailScreen({
  maskedEmail,
  onSubmitIntent,
  onResend,
  onChangeEmail,
  busy = false,
  resendBusy = false,
  changeBusy = false,
  resendRemainingSeconds,
  failure,
  notice,
  missingContext = false,
  onBack,
}: {
  maskedEmail?: string | null;
  onSubmitIntent?: AuthSubmissionHandler<VerifyEmailFormValues>;
  onResend?: () => Promise<boolean>;
  onChangeEmail?: AuthSubmissionHandler<{ email: string }>;
  busy?: boolean;
  resendBusy?: boolean;
  changeBusy?: boolean;
  resendRemainingSeconds?: number;
  failure?: AuthFailure;
  notice?: string;
  missingContext?: boolean;
  onBack?: () => void;
}) {
  const router = useRouter();
  const destination = maskedEmail?.includes('*') ? maskedEmail.trim() : undefined;
  const form = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    mode: 'onSubmit',
    defaultValues: { code: '' },
  });
  const submit = useAuthSubmissionIntent(onSubmitIntent);
  const [changing, setChanging] = useState(false);
  const wrong = isWrongCode(failure) ? failure : undefined;
  const { count, shake } = useShake(wrong);
  const code = form.watch('code');
  useEffect(() => {
    if (!wrong) return;
    form.resetField('code');
    form.setFocus('code');
  }, [form, wrong]);
  const send = () =>
    void form.handleSubmit(async (values) => {
      if (await submit(values)) form.resetField('code');
    }, shake)();
  const waiting = resendRemainingSeconds ? resendRemainingSeconds : 0;
  if (missingContext)
    return (
      <AuthScaffold
        backFallback={routes.auth.signIn}
        onBack={onBack}
        sun={0.3}
        title="Let’s get you a new code"
        subtitle="Sign in with your email and password. We’ll send a fresh code if your email still needs it."
      >
        <AuthProblem failure={failure} />
        <Appear order={1}>
          <AuthAction
            label="Go to sign in"
            onPress={() => {
              onBack?.();
              router.replace(routes.auth.signIn);
            }}
          />
        </Appear>
      </AuthScaffold>
    );
  return (
    <AuthScaffold
      backFallback={routes.auth.signIn}
      onBack={onBack}
      sun={0.5}
      title="Check your email"
      subtitle={
        <>
          We sent a 6-digit code to{' '}
          <DayText variant="bodyLarge" color="textPrimary">
            {destination ?? 'your email'}
          </DayText>
          . It works for 10 minutes.
        </>
      }
      footer={
        <>
          <AuthAction
            label={waiting ? `New code in ${clock(waiting)}` : 'Send a new code'}
            variant="text"
            loading={resendBusy}
            loadingLabel="Sending"
            disabled={Boolean(waiting) || busy || changeBusy}
            onPress={
              onResend
                ? () =>
                    void onResend().then((sent) => {
                      if (sent) form.resetField('code');
                    })
                : undefined
            }
          />
          <AuthAction
            label="Use a different email"
            variant="text"
            disabled={busy || resendBusy || changing}
            onPress={onChangeEmail ? () => setChanging(true) : undefined}
          />
        </>
      }
    >
      {failure ? (
        <AuthProblem failure={wrong ? undefined : failure} />
      ) : notice ? (
        <Banner variant="success" alert message={notice} />
      ) : null}
      {changing && onChangeEmail ? (
        <ChangeEmail
          busy={changeBusy}
          onSend={onChangeEmail}
          onDone={() => {
            form.resetField('code');
            setChanging(false);
          }}
          onCancel={() => setChanging(false)}
        />
      ) : (
        <>
          <AuthCard shake={count}>
            <ControlledCodeEntry
              control={form.control}
              name="code"
              // Gone with the first new digit.
              refused={!code && wrong?.kind === 'operation' ? wrong.message : undefined}
            />
          </AuthCard>
          <Appear order={2}>
            <AuthAction
              label="Continue"
              loading={busy}
              loadingLabel="Checking"
              disabled={resendBusy}
              onPress={send}
            />
          </Appear>
        </>
      )}
    </AuthScaffold>
  );
}

function ChangeEmail({
  busy,
  onSend,
  onDone,
  onCancel,
}: {
  busy: boolean;
  onSend: AuthSubmissionHandler<{ email: string }>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const form = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });
  const { count, shake } = useShake();
  const send = () =>
    void form.handleSubmit(async (values) => {
      if (await onSend(values)) onDone();
    }, shake)();
  return (
    <AuthCard order={0} shake={count}>
      <ControlledEmailField
        control={form.control}
        name="email"
        autoFocus
        editable={!busy}
        returnKeyType="send"
        onSubmitEditing={send}
      />
      <AuthAction
        label="Send the code there"
        loading={busy}
        loadingLabel="Sending"
        onPress={send}
      />
      <AuthAction label="Cancel" variant="text" disabled={busy} onPress={onCancel} />
    </AuthCard>
  );
}

export function ConnectedVerifyEmailScreen() {
  const router = useRouter();
  const controller = useVerificationController({
    onFinished: () => router.replace(routes.auth.signIn),
  });
  const deadline = useAuthoritativeDeadline(
    controller.retryDeadlineMs ?? controller.presentation?.resendAvailableAt,
  );
  return (
    <VerifyEmailScreen
      maskedEmail={controller.presentation?.maskedEmail}
      missingContext={!controller.presentation}
      onSubmitIntent={({ code }) => controller.verifyCode(code)}
      onResend={controller.resendCode}
      onChangeEmail={({ email }) => controller.changeEmail(email)}
      busy={controller.isVerifying}
      resendBusy={controller.isResending}
      changeBusy={controller.isChangingEmail}
      resendRemainingSeconds={deadline.remainingSeconds}
      failure={controller.failure}
      notice={controller.notice}
      onBack={controller.clear}
    />
  );
}
