import { StateCard } from '@/design-system/daylight';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { LifeWorkoutCard } from '../components/LifeWorkoutCard';

/** Life while Workout is on: Workout first, then what is still to come. */
export function LifeWithWorkout({ soon }: { soon: string }) {
  return (
    <TabScreen testID="life-screen" headerOrnament>
      <ShellHeader title="Life" />
      <LifeWorkoutCard />
      <StateCard tone="notice" icon="grid" title="Coming soon" body={soon} />
    </TabScreen>
  );
}
