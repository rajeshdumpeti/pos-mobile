import { Stack } from 'expo-router';
import { useReducedMotion } from '@/features/today/motion';
import { useTheme } from '@/design-system/theme';

import { ProtectedAppBoundary } from '@/navigation';
import { PlanningSessionScope } from '@/features/today/PlanningProvider';
import { ProgramsRuntime } from '@/features/programs/ProgramsRuntime';
import { WaterRuntime } from '@/features/water/WaterRuntime';
import { TrainingProvider } from '@/features/workout/TrainingProvider';
import { TellCoachProvider } from '@/features/workout/tell/TellCoachProvider';
import { WorkoutRuntime } from '@/features/workout/WorkoutRuntime';
import { FoodReminders } from '@/features/food/FoodReminders';
import { SpokenFood } from '@/features/food/SpokenFood';
import { FoodProvider } from '@/features/food/FoodProvider';
import { FocusProvider } from '@/features/focus/FocusProvider';
import { RemindersProvider } from '@/features/reminders/RemindersProvider';
import { VoiceEntryProvider } from '@/features/voice/VoiceEntryProvider';

export default function AppLayout() {
  const theme = useTheme(),
    { reduced } = useReducedMotion();
  return (
    <ProtectedAppBoundary>
      <PlanningSessionScope>
        <RemindersProvider />
        <ProgramsRuntime />
        <WaterRuntime />
        <WorkoutRuntime />
        <TrainingProvider>
          <FoodProvider>
            <FoodReminders />
            <SpokenFood />
            <FocusProvider>
              <VoiceEntryProvider>
                <TellCoachProvider>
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
                        // The same kind of side panel as Profile (a transparent modal that animates
                        // itself), so opening it over Profile and closing it again is the path the app
                        // already uses. A normal card pushed over a transparent modal got stuck.
                        presentation: 'transparentModal',
                        gestureEnabled: false,
                        contentStyle: { backgroundColor: 'transparent' },
                      }}
                    />
                    <Stack.Screen
                      name="settings"
                      options={{ animation: reduced ? 'fade' : 'slide_from_bottom' }}
                    />
                    <Stack.Screen name="quick-log" options={{ presentation: 'card' }} />
                    <Stack.Screen name="focus" options={{ animation: 'fade' }} />
                    <Stack.Screen
                      name="review-pictures"
                      // Swiping belongs to the pictures, not to going back.
                      options={{ animation: 'fade', gestureEnabled: false }}
                    />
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
                </TellCoachProvider>
              </VoiceEntryProvider>
            </FocusProvider>
          </FoodProvider>
        </TrainingProvider>
      </PlanningSessionScope>
    </ProtectedAppBoundary>
  );
}
