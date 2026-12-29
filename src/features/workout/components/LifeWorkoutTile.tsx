import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { LifeTile, LifeTileLoading } from '@/features/app-shell/LifeTiles';
import { useTheme } from '@/design-system/theme';
import { useWorkout } from '../data/useWorkout';
import { weekOf } from '../logic/schedule';
import { countOf, goingLine, lifeLine } from '../logic/words';
import { useTraining } from '../TrainingContext';
import { workoutRoutes } from '../routes';

/** Workout inside Life. A problem is said on this one square and never blocks the rest of Life. */
export function LifeWorkoutTile() {
  const router = useRouter();
  const { schedule, loading, offline, failure, off } = useWorkout();
  const { training } = useTraining();
  if (off) return null;
  if (training)
    return (
      <LifeTile
        icon="dumbbell"
        tone="dusk"
        title="Workout"
        line={`${training.name} is going on\n${goingLine(training)}`}
        onPress={() => router.navigate(workoutRoutes.training)}
      />
    );
  if (loading) return <LifeTileLoading title="Workout" />;
  const line = schedule
    ? lifeLine(schedule)
    : offline || failure?.kind === 'offline'
      ? 'No signal. Connect to see your plan.'
      : 'Could not load. Tap to try again.';
  const week = schedule?.plan ? weekOf(schedule, schedule.today) : undefined;
  return (
    <LifeTile
      icon="dumbbell"
      tone="dusk"
      title="Workout"
      line={line}
      picture={week ? <Dots {...week} /> : undefined}
      spoken={
        week
          ? `Workout, ${line.replace('\n', '. ')}. ${week.done} of ${countOf(week.goal, 'workout')} this week`
          : undefined
      }
      onPress={() => router.navigate(workoutRoutes.home)}
    />
  );
}

/** One dot for each workout this week was meant to have. Filled when it is done. */
function Dots({ done, goal }: { done: number; goal: number }) {
  const { colors } = useTheme().daylight;
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: goal }, (_, index) => (
        <View
          key={index}
          style={{
            width: 9,
            height: 9,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: colors.dusk,
            backgroundColor: index < done ? colors.dusk : 'transparent',
          }}
        />
      ))}
    </View>
  );
}
