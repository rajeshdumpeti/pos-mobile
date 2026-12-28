import { isFocusBuildEnabled, isProgramsBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { ComingSoonScreen } from '@/features/app-shell/ShellScreens';
import { FocusCard } from '@/features/focus/components/FocusRows';
import { LifeWithFocus } from '@/features/focus/screens/LifeWithFocus';
import { LifeWithPrograms } from '@/features/programs/screens/LifeWithPrograms';
import { LifeWorkoutCard } from '@/features/workout/components/LifeWorkoutCard';
import { LifeWithWorkout } from '@/features/workout/screens/LifeWithWorkout';

/** Names only what is not here yet. */
function comingSoon(workout: boolean, focus: boolean) {
  const areas = ['nutrition', ...(workout ? [] : ['workout']), 'money'];
  const list = focus ? `${areas.join(', ')} and health` : `${areas.join(', ')}, health and focus`;
  return `${workout || focus ? 'More' : 'Your'} life areas will live here: ${list}.`;
}

export default function Life() {
  const workout = isWorkoutBuildEnabled();
  const focus = isFocusBuildEnabled();
  const soon = comingSoon(workout, focus);
  const training = workout ? <LifeWorkoutCard /> : null;
  if (isProgramsBuildEnabled())
    return (
      <LifeWithPrograms
        soon={soon}
        first={
          <>
            {training}
            <FocusCard />
          </>
        }
      />
    );
  if (focus) return <LifeWithFocus soon={soon} first={training} />;
  if (workout) return <LifeWithWorkout soon={soon} />;
  return <ComingSoonScreen title="Life" icon="grid" body={soon} />;
}
