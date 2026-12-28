import { isProgramsBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { ComingSoonScreen } from '@/features/app-shell/ShellScreens';
import { LifeWithPrograms } from '@/features/programs/screens/LifeWithPrograms';
import { LifeWorkoutCard } from '@/features/workout/components/LifeWorkoutCard';
import { LifeWithWorkout } from '@/features/workout/screens/LifeWithWorkout';
const soon = 'Your life areas will live here: nutrition, workout, money, health and focus.';
const soonWithWorkout = 'More life areas will live here: nutrition, money, health and focus.';
export default function Life() {
  const workout = isWorkoutBuildEnabled();
  if (isProgramsBuildEnabled())
    return (
      <LifeWithPrograms
        soon={workout ? soonWithWorkout : soon}
        first={workout ? <LifeWorkoutCard /> : null}
      />
    );
  if (workout) return <LifeWithWorkout soon={soonWithWorkout} />;
  return <ComingSoonScreen title="Life" icon="grid" body={soon} />;
}
