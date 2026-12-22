import { useRouter } from 'expo-router';
import { DayText } from '@/design-system/daylight';
import { routes } from '@/navigation/routes';
import { AuthScaffold } from '../components/AuthScaffold';
import { AuthAction } from '../components/AuthAction';

export function WelcomeScreen() {
  const router = useRouter();
  return (
    <AuthScaffold
      welcome
      mark
      title="Welcome to POS"
      subtitle="A little clarity. A little momentum. Your journey continues here."
      footer={
        <>
          <AuthAction label="Continue with Email" onPress={() => router.push(routes.auth.signIn)} />
          <DayText variant="caption" color="textSecondary" style={{ textAlign: 'center' }}>
            New to POS?
          </DayText>
          <AuthAction
            label="Create Account"
            variant="secondary"
            onPress={() => router.push(routes.auth.createAccount)}
          />
        </>
      }
    />
  );
}
