import { useRouter } from 'expo-router';
import { Skeleton, SkeletonGroup } from '@/design-system/daylight';
import { useWorkout } from '../data/useWorkout';
import { lifeLine } from '../logic/words';
import { workoutRoutes } from '../routes';
import { Row, RowCard } from './parts';

/** Workout inside Life. A problem is said on this one row and never blocks the rest of Life. */
export function LifeWorkoutCard() {
  const router = useRouter();
  const { schedule, loading, offline, failure, off } = useWorkout();
  if (off) return null;
  if (loading)
    return (
      <SkeletonGroup accessibilityLabel="Loading Workout">
        <Skeleton height={70} radius="summary" />
      </SkeletonGroup>
    );
  const line = schedule
    ? lifeLine(schedule)
    : offline || failure?.kind === 'offline'
      ? 'No signal. Connect to see your plan.'
      : 'Could not load. Tap to try again.';
  return (
    <RowCard>
      <Row
        icon="dumbbell"
        title="Workout"
        line={line}
        last
        onPress={() => router.navigate(workoutRoutes.home)}
      />
    </RowCard>
  );
}
