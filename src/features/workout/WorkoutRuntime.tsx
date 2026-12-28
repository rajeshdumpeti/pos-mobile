import { isWorkoutBuildEnabled } from '@/config/env';
import { useWorkoutFreshness } from './data/useWorkout';

/** Mounted once beside the signed-in screens. Renders nothing; keeps the shared answer fresh. */
export function WorkoutRuntime() {
  return isWorkoutBuildEnabled() ? <Fresh /> : null;
}
function Fresh() {
  useWorkoutFreshness();
  return null;
}
