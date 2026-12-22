import { Stack } from 'expo-router';
import { useReducedMotion } from '@/features/today/motion';
import { useTheme } from '@/design-system/theme';

import { ProtectedAppBoundary } from '@/navigation';
import { PlanningSessionScope } from '@/features/today/PlanningProvider';
import { VoiceEntryProvider } from '@/features/voice/VoiceEntryProvider';

export default function AppLayout() {
  const theme = useTheme(),
    { reduced } = useReducedMotion();
  return (
    <ProtectedAppBoundary>
      <PlanningSessionScope>
        <VoiceEntryProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'none',
              // Transparent, so the shared colour field behind the navigator shows through.
              // Native modals draw their own copy of it (ModalGlassField) over an opaque base.
              contentStyle: { backgroundColor: 'transparent' },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="notification-permission"
              options={{
                presentation: 'modal',
                gestureEnabled: false,
                animation: reduced ? 'fade' : 'slide_from_bottom',
                contentStyle: { backgroundColor: theme.daylight.colors.background },
              }}
            />
            <Stack.Screen
              name="notifications"
              options={{
                presentation: 'transparentModal',
                gestureEnabled: false,
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            <Stack.Screen
              name="profile"
              options={{
                presentation: 'transparentModal',
                gestureEnabled: false,
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            <Stack.Screen
              name="privacy"
              options={{
                presentation: 'card',
                // Opaque: it opens over the transparent Profile panel and must hide it.
                contentStyle: { backgroundColor: theme.daylight.colors.background },
              }}
            />
            <Stack.Screen name="quick-log" options={{ presentation: 'card' }} />
            <Stack.Screen
              name="plan-item-new"
              options={{
                presentation: 'modal',
                animation: reduced ? 'fade' : 'slide_from_bottom',
                contentStyle: { backgroundColor: theme.daylight.colors.background },
              }}
            />
            <Stack.Screen name="plan-item" options={{ presentation: 'card' }} />
            <Stack.Screen
              name="plan-item-edit"
              options={{
                presentation: 'modal',
                animation: reduced ? 'fade' : 'slide_from_bottom',
                contentStyle: { backgroundColor: theme.daylight.colors.background },
              }}
            />
          </Stack>
        </VoiceEntryProvider>
      </PlanningSessionScope>
    </ProtectedAppBoundary>
  );
}
