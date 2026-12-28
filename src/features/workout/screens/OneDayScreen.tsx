import { Redirect, useLocalSearchParams } from 'expo-router';
import { DayScreen } from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import { DayPlan } from '../components/DayPlan';
import { TrainingToast } from '../components/TrainingToast';
import { PageHeader } from '../components/parts';
import { useWorkout } from '../data/useWorkout';
import { longDate } from '../logic/dates';
import { workoutRoutes } from '../routes';

/** One day of the week card: what was done, what is planned, or how a rest day felt. */
export function OneDayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const navigation = useSafeNavigation();
  const { overview, schedule, loading } = useWorkout();
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(date ?? '');
  if (!isDate || (!loading && !schedule)) return <Redirect href={workoutRoutes.home} />;
  return (
    <DayScreen tabBar={false} testID="workout-day" overlay={<TrainingToast bottom={34} />}>
      <PageHeader
        title={longDate(date)}
        onBack={() => navigation.backOrReplace(routes.app.index)}
      />
      {overview && schedule ? (
        <DayPlan date={date} overview={overview} schedule={schedule} />
      ) : null}
    </DayScreen>
  );
}
