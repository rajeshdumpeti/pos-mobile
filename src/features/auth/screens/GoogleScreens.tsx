import { useEffect } from 'react';
import { View } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthProblem } from '../components/AuthProblem';
import { AuthScaffold } from '../components/AuthScaffold';
import { ForgotLink } from '../components/ForgotLink';
import { GoogleAction } from '../components/GoogleAction';
import { GoogleProblem } from '../components/GoogleProblem';
import { LegalBoundary, useConsent } from '../components/LegalBoundary';
import { PersonRow } from '../components/PersonRow';
import { useShake } from '../components/Shake';
import { isRefusedPassword } from '../domain';
import { ControlledPasswordField, passwordOnlySchema, type PasswordOnlyFormValues } from '../forms';
import { googleStepRoutes, useGoogle, useRegistrationPolicy, useRetryPause } from '../integration';

function useGooglePage() {
  const router = useRouter();
  const google = useGoogle({
    onStep: (step) => router.replace(googleStepRoutes[step]),
    onSignedIn: () => router.replace(routes.app.index),
  });
  return { google, wait: useRetryPause(google.failure) };
}

/** Google's answer is only good for a few minutes. Afterwards the page asks for it again. */
function AskAgain({ google, wait }: ReturnType<typeof useGooglePage>) {
  return (
    <AuthScaffold
      sun={0.4}
      title="Once more with Google"
      subtitle="Google’s answer works for a few minutes only. Please continue again."
      onBack={google.clear}
    >
      <GoogleProblem google={google} wait={wait} />
      <Appear order={1}>
        <GoogleAction loading={google.busy} disabled={Boolean(wait)} onPress={google.choose} />
      </Appear>
    </AuthScaffold>
  );
}

/** Google knows this person, POS does not yet. */
export function GoogleNewScreen() {
  const { google, wait } = useGooglePage();
  const policy = useRegistrationPolicy();
  const consent = useConsent(policy.data);
  if (!google.person) return <AskAgain google={google} wait={wait} />;
  const send = () => {
    if (policy.data && consent.check()) void google.createAccount(policy.data);
  };
  return (
    <AuthScaffold
      sun={0.6}
      title="Almost there"
      subtitle="Google confirmed your email, so there is no code and no password."
      onBack={google.clear}
      footer={
        <AuthAction
          variant="text"
          label="Use another Google account"
          disabled={google.busy}
          onPress={google.choose}
        />
      }
    >
      <AuthProblem failure={google.failure} wait={wait} onRetry={send} />
      <AuthCard>
        <PersonRow {...google.person} />
      </AuthCard>
      <LegalBoundary
        policy={policy.data}
        failed={policy.isError}
        onRetry={() => void policy.refetch()}
        consent={consent.fields}
        disabled={google.busy}
      />
      <Appear order={3}>
        <AuthAction
          label="Create account"
          loading={google.busy}
          loadingLabel="One moment"
          disabled={!policy.data || Boolean(wait)}
          onPress={send}
        />
      </Appear>
    </AuthScaffold>
  );
}

/** The email has a POS password already. It proves once that both belong to the same person. */
export function GoogleConnectScreen() {
  const { google, wait } = useGooglePage();
  const form = useForm<PasswordOnlyFormValues>({
    resolver: zodResolver(passwordOnlySchema),
    defaultValues: { password: '' },
  });
  const refused = isRefusedPassword(google.failure) ? google.failure : undefined;
  const { count, shake } = useShake(refused);
  useEffect(() => {
    if (!refused) return;
    form.resetField('password');
    form.setFocus('password');
  }, [form, refused]);
  if (!google.person) return <AskAgain google={google} wait={wait} />;
  const send = () =>
    void form.handleSubmit(async ({ password }) => google.connect(password), shake)();
  return (
    <AuthScaffold
      sun={0.6}
      title="You already have an account"
      subtitle="Enter your POS password once. After that, Google works too."
      onBack={google.clear}
      footer={
        <AuthAction
          variant="text"
          label="Use another Google account"
          disabled={google.busy}
          onPress={google.choose}
        />
      }
    >
      <AuthProblem failure={google.failure} wait={wait} onRetry={send} />
      <AuthCard shake={count}>
        <PersonRow {...google.person} />
        <View>
          <ControlledPasswordField
            control={form.control}
            name="password"
            label="POS password"
            autoComplete="current-password"
            textContentType="password"
            editable={!google.busy}
            returnKeyType="go"
            onSubmitEditing={send}
          />
          <ForgotLink disabled={google.busy} />
        </View>
      </AuthCard>
      <Appear order={2}>
        <AuthAction
          label="Connect Google"
          loading={google.busy}
          loadingLabel="One moment"
          disabled={Boolean(wait)}
          onPress={send}
        />
      </Appear>
    </AuthScaffold>
  );
}
