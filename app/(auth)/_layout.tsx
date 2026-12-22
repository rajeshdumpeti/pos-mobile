import { Stack } from 'expo-router';
import { useTheme } from '@/design-system/theme';
import { useAuthReducedMotion } from '@/features/auth/presentation/useAuthMotion';
import { AuthRouteBoundary } from '@/navigation';

export default function AuthLayout() {
  const theme = useTheme();
  const reduced = useAuthReducedMotion();
  return (
    <AuthRouteBoundary>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'fade',
<<<<<<< HEAD
          contentStyle: { backgroundColor: 'transparent' },
=======
          contentStyle: { backgroundColor: theme.daylight.colors.background },
>>>>>>> origin/develop
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="welcome" />
        <Stack.Screen
          name="forgot-password"
          options={{
            presentation: 'modal',
            animation: reduced ? 'none' : 'slide_from_bottom',
            contentStyle: { backgroundColor: theme.daylight.colors.background },
          }}
        />
      </Stack>
    </AuthRouteBoundary>
  );
}
