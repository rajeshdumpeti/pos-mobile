import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { DayText, Icon } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthCard } from '../components/AuthCard';
import { AuthScaffold } from '../components/AuthScaffold';
import { RetryPeriod } from '../components/RetryPeriod';
import { useGoogleAvailable } from '../integration';

function ReturnToSignIn({ label = 'Back to sign in' }: { label?: string }) {
  const router = useRouter();
  return (
    <Appear order={2}>
      <AuthAction label={label} onPress={() => router.replace(routes.auth.signIn)} />
    </Appear>
  );
}

/** Says the same for every email, so nobody can find out who has an account. */
export function ResetSentScreen({ google = false }: { google?: boolean }) {
  const router = useRouter();
  return (
    <AuthScaffold
      backFallback={routes.auth.signIn}
      sun={0.5}
      title="Check your email"
      subtitle="If this email has a POS password, a link is on its way. It works once, for 30 minutes."
      footer={
        <AuthAction
          variant="text"
          label="Try another email"
          onPress={() => router.replace(routes.auth.forgotPassword)}
        />
      }
    >
      <AuthCard>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Icon name="mail" size={22} color="accentStrong" />
          <View style={{ flex: 1, gap: 2 }}>
            <DayText variant="label">Nothing there?</DayText>
            <DayText variant="caption" color="textSecondary">
              {google
                ? 'Look in spam. If you joined with Google, you have no POS password: use Continue with Google.'
                : 'Look in spam, or try another email.'}
            </DayText>
          </View>
        </View>
      </AuthCard>
      <ReturnToSignIn />
    </AuthScaffold>
  );
}
export function ConnectedResetSentScreen() {
  return <ResetSentScreen google={useGoogleAvailable()} />;
}

export function PasswordUpdatedScreen() {
  return (
    <AuthScaffold
      backFallback={routes.auth.signIn}
      sun={0.8}
      title="Password saved"
      subtitle="You’re logged out on every phone. Sign in with the new password."
    >
      <ReturnToSignIn label="Sign in" />
    </AuthScaffold>
  );
}
export function OfflineScreen() {
  return (
    <AuthScaffold
      sun={0.2}
      title="You’re offline"
      subtitle="Check your internet connection, then try again."
    >
      <AuthAction label="Try again" />
    </AuthScaffold>
  );
}
export function RateLimitedScreen() {
  return (
    <AuthScaffold
      sun={0.2}
      title="Too many tries"
      subtitle="We paused this to protect the account. Please wait a little."
    >
      <RetryPeriod />
      <AuthAction label="Try again" />
    </AuthScaffold>
  );
}
export function SecurityScreen() {
  return (
    <AuthScaffold
      sun={0.2}
      title="Something went wrong"
      subtitle="That didn’t work. Please try again later."
    >
      <AuthAction label="Try again" />
    </AuthScaffold>
  );
}
