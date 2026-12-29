import { Redirect, Stack } from 'expo-router';
import { isProfileBuildEnabled } from '@/config/env';
import { useTheme } from '@/design-system/theme';
import { useReducedMotion } from '@/features/today/motion';
import { routes } from '@/navigation';

export default function SettingsLayout() {
  const { reduced } = useReducedMotion();
  const { daylight } = useTheme();
  if (!isProfileBuildEnabled()) return <Redirect href={routes.app.profile} />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'fade' : 'slide_from_right',
        contentStyle: { backgroundColor: daylight.colors.background },
      }}
    />
  );
}
