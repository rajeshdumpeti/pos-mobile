import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DayScreen, DayText, RoundButton, Skeleton, SkeletonGroup } from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import { FailureBanner, PageHeader } from '../components/parts';
import { TrainingToast } from '../components/TrainingToast';
import { WeekReport } from '../components/WeekReport';
import { useFirstUnit, useWorkout } from '../data/useWorkout';
import { addDays, shortDate, weekStart } from '../logic/dates';
import { firstWeek, weekReport } from '../logic/week';
import { workoutRoutes } from '../routes';

/** How the week went, and the weeks before it. */
export function WeekScreen() {
  const navigation = useSafeNavigation();
  const { overview, schedule, today, loading, offline } = useWorkout();
  const [back, setBack] = useState(0);
  const plan = overview?.plan;
  const firstUnit = useFirstUnit(Boolean(overview) && !plan);
  if (!loading && !overview) return <Redirect href={workoutRoutes.home} />;
  const from = addDays(weekStart(today), -7 * back);
  const report = overview && schedule && weekReport(overview, schedule, from);
  const isFirst = !overview || from <= firstWeek(overview, today);
  return (
    <DayScreen tabBar={false} testID="workout-week" overlay={<TrainingToast bottom={34} />}>
      <PageHeader
        title={back === 0 ? 'Your week' : back === 1 ? 'Last week' : `${back} weeks ago`}
        onBack={() => navigation.backOrReplace(routes.app.index)}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <RoundButton
          icon="back"
          accessibilityLabel="Week before"
          disabled={isFirst}
          onPress={() => setBack(back + 1)}
        />
        <View style={{ flex: 1 }}>
          <DayText variant="label" style={{ textAlign: 'center' }}>
            {`${shortDate(from)} to ${shortDate(addDays(from, 6))}`}
          </DayText>
          {report?.going ? (
            <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
              Still going
            </DayText>
          ) : null}
        </View>
        <RoundButton
          icon="chev"
          accessibilityLabel="Next week"
          disabled={back === 0}
          onPress={() => setBack(back - 1)}
        />
      </View>
      {offline ? (
        <FailureBanner
          failure={{ kind: 'offline', message: 'No signal. This is what you last saw here.' }}
        />
      ) : null}
      {report ? (
        <WeekReport key={from} report={report} unit={plan?.weight_unit ?? firstUnit} />
      ) : (
        <SkeletonGroup accessibilityLabel="Loading your week" style={{ gap: 14 }}>
          <Skeleton height={180} radius="summary" />
          <Skeleton height={130} radius="coach" />
        </SkeletonGroup>
      )}
    </DayScreen>
  );
}
