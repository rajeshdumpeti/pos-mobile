import { useRouter } from 'expo-router';
import { DayText } from '@/design-system/daylight';
import { Touch } from '@/features/workout/components/Touch';
import { routes } from '@/navigation/routes';

/** Under a password field, at the right. */
export function ForgotLink({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel="Forgot password?"
      disabled={disabled}
      onPress={() => router.navigate(routes.auth.forgotPassword)}
      radius={14}
      outerStyle={{ alignSelf: 'flex-end', marginBottom: -10 }}
      style={{ minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' }}
    >
      <DayText variant="link" color="accentStrong">
        Forgot password?
      </DayText>
    </Touch>
  );
}
