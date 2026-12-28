import { isWorkoutBuildEnabled } from '@/config/env';
import { usePlanCopy } from './data/usePlanCopy';
import { useWorkoutFreshness } from './data/useWorkout';

/** Mounted once beside the signed-in screens. Renders nothing; keeps the shared answer fresh, also after a cold start without a signal. */
export function WorkoutRuntime() {
  return isWorkoutBuildEnabled() ? <Fresh /> : null;
}
function Fresh() {
  useWorkoutFreshness();
  usePlanCopy();
  return null;
}
