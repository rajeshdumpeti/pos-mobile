import { useRouter } from 'expo-router';
import { Appear } from '@/features/workout/components/Appear';
import { routes } from '@/navigation/routes';
import { AuthAction } from '../components/AuthAction';
import { AuthScaffold } from '../components/AuthScaffold';
import { GoogleAction } from '../components/GoogleAction';
import { GoogleProblem, type GoogleChoice } from '../components/GoogleProblem';
import { googleStepRoutes, useGoogle, useRetryPause, useSignedInBefore } from '../integration';

/**
 * The first page. On a new phone the main way is a new account; on a phone where somebody signed in
 * before, it is signing in. The other way is always one tap away.
 */
export function WelcomeScreen({
  before = false,
  google,
  wait,
}: {
  before?: boolean;
  google?: GoogleChoice;
  wait?: number;
}) {
  const router = useRouter();
  const signIn = () => router.push(routes.auth.signIn);
  const create = () => router.push(routes.auth.createAccount);
  const busy = Boolean(google?.busy);
  return (
    <AuthScaffold
      welcome
      sun={0.8}
      title={before ? 'Welcome back' : 'Welcome to POS'}
      subtitle={
        before
          ? 'Your day is waiting. Pick up where you left off.'
          : 'A little clarity. A little momentum. Your journey starts here.'
      }
    >
      <GoogleProblem google={google} wait={wait} />
      <Appear order={3} style={{ gap: 16 }}>
        {google?.available ? (
          <GoogleAction
            loading={busy}
            disabled={Boolean(wait)}
            onPress={() => void google.choose()}
          />
        ) : null}
        <AuthAction
          label={before ? 'Sign in with email' : 'Sign up with email'}
          disabled={busy}
          onPress={before ? signIn : create}
        />
      </Appear>
      <Appear order={4} style={{ paddingTop: 4, paddingBottom: 8 }}>
        <AuthAction
          variant="text"
          label={before ? 'New here? Create account' : 'Already have an account? Sign in'}
          disabled={busy}
          onPress={before ? create : signIn}
        />
      </Appear>
    </AuthScaffold>
  );
}

export function ConnectedWelcomeScreen() {
  const router = useRouter();
  const before = useSignedInBefore();
  const google = useGoogle({
    onStep: (step) => router.push(googleStepRoutes[step]),
    onSignedIn: () => router.replace(routes.app.index),
  });
  return <WelcomeScreen before={before} google={google} wait={useRetryPause(google.failure)} />;
}
