import { Redirect, Stack } from 'expo-router';
import { isProgramsBuildEnabled } from '@/config/env';
import { useTheme } from '@/design-system/theme';
import { DraftProvider } from '@/features/programs/DraftProvider';
import { useReducedMotion } from '@/features/today/motion';
import { routes } from '@/navigation';

export default function ProgramsLayout() {
  const theme = useTheme(),
    { reduced } = useReducedMotion();
  if (!isProgramsBuildEnabled()) return <Redirect href={routes.app.life} />;
  return (
    <DraftProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen
          name="check-in"
          options={{
            presentation: 'modal',
            animation: reduced ? 'fade' : 'slide_from_bottom',
            contentStyle: { backgroundColor: theme.daylight.colors.background },
          }}
        />
      </Stack>
    </DraftProvider>
  );
}
