import { Redirect, Stack } from 'expo-router';
import { isWorkoutBuildEnabled } from '@/config/env';
import { PlanDraftProvider } from '@/features/workout/PlanDraftProvider';
import { routes } from '@/navigation';

export default function WorkoutLayout() {
  if (!isWorkoutBuildEnabled()) return <Redirect href={routes.app.life} />;
  return (
    <PlanDraftProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
    </PlanDraftProvider>
  );
}
