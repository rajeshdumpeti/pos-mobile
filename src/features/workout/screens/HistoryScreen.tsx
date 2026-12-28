import { useRouter } from 'expo-router';
import { Fragment, useMemo } from 'react';
import {
  DayScreen,
  DayText,
  GlassCard,
  Skeleton,
  SkeletonGroup,
  StateCard,
} from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import { useTraining } from '../TrainingContext';
import { feelingLabel } from '../components/RestDay';
import { TrainingToast } from '../components/TrainingToast';
import { Waiting } from '../components/Waiting';
import { Action, FailureBanner, PageHeader, Row, RowCard, SectionTitle } from '../components/parts';
import { useHistory } from '../data/useRecords';
import { longDate, monthName } from '../logic/dates';
import { doneCount } from '../logic/records';
import { countOf } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { Workout } from '../types';

/** Every workout, month by month, and the rest days with a word about them. */
export function HistoryScreen() {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { unsent } = useTraining();
  const history = useHistory();
  const { workouts, overview, loading, offline, failure, refresh } = history;
  const months = useMemo(() => byMonth(workouts ?? []), [workouts]);
  const rests = (overview?.rest_notes ?? [])
    .slice()
    .sort((a, b) => b.local_date.localeCompare(a.local_date));
  const waits = (id: string) => unsent.some((item) => item.id === id);
  return (
    <DayScreen tabBar={false} testID="workout-history" overlay={<TrainingToast bottom={34} />}>
      <PageHeader title="History" onBack={() => navigation.backOrReplace(routes.app.index)} />
      {workouts ? (
        <>
          <FailureBanner
            failure={
              failure ??
              (offline
                ? { kind: 'offline', message: 'No signal. This is what you last saw here.' }
                : undefined)
            }
            actionLabel={offline ? undefined : 'Try again'}
            onAction={offline ? undefined : refresh}
          />
          {unsent.some((item) => item.refused) ? <Waiting /> : null}
          {workouts.length > 0 ? (
            <RowCard>
              <Row
                icon="sun"
                title="Your week"
                line="What went up, and what I see"
                last
                onPress={() => router.navigate(workoutRoutes.week)}
              />
            </RowCard>
          ) : null}
          {workouts.length === 0 ? (
            <GlassCard radius={24} style={{ padding: 16, gap: 3 }}>
              <DayText variant="heading">No workouts yet</DayText>
              <DayText color="textSecondary">Your first one shows up here, with every set.</DayText>
            </GlassCard>
          ) : null}
          {months.map(({ month, items }) => (
            <Fragment key={month}>
              <SectionTitle title={monthName(month)} line={countOf(items.length, 'workout')} />
              <RowCard>
                {items.map((workout, index) => {
                  const { done, all } = doneCount(workout);
                  return (
                    <Row
                      key={workout.id}
                      icon="check"
                      tone="success"
                      title={workout.name}
                      line={[longDate(workout.local_date), waits(workout.id) && 'not sent yet']
                        .filter(Boolean)
                        .join(', ')}
                      value={done === all ? String(done) : `${done} of ${all}`}
                      valueLine={all === 1 ? 'set' : 'sets'}
                      last={index === items.length - 1}
                      onPress={() =>
                        router.navigate({
                          pathname: workoutRoutes.details,
                          params: { id: workout.id },
                        })
                      }
                    />
                  );
                })}
              </RowCard>
            </Fragment>
          ))}
          <FailureBanner failure={history.olderFailure} />
          {history.hasOlder ? (
            <Action
              label="Show older workouts"
              busy={history.loadingOlder}
              disabled={offline}
              onPress={history.loadOlder}
            />
          ) : null}
          {rests.length > 0 ? (
            <>
              <SectionTitle title="Rest days" line="Only days where you wrote something down" />
              <RowCard>
                {rests.map((rest, index) => (
                  <Row
                    key={rest.local_date}
                    icon="moon"
                    tone="quiet"
                    title={feelingLabel(rest.feeling) ?? 'Note'}
                    line={longDate(rest.local_date)}
                    last={index === rests.length - 1}
                    onPress={() =>
                      router.navigate({
                        pathname: workoutRoutes.day,
                        params: { date: rest.local_date },
                      })
                    }
                  />
                ))}
              </RowCard>
            </>
          ) : null}
        </>
      ) : loading ? (
        <SkeletonGroup accessibilityLabel="Loading your history">
          <Skeleton height={320} radius="summary" />
        </SkeletonGroup>
      ) : (
        <StateCard
          tone={offline ? 'notice' : 'error'}
          icon={offline ? 'wifi' : undefined}
          title={offline ? 'No signal' : 'We can’t load your history'}
          body={
            offline
              ? 'Your history is safe. It shows here when you are back online.'
              : (failure?.message ?? 'Try again in a moment.')
          }
          actionLabel="Try again"
          onAction={refresh}
          referenceText={failure?.requestId ? `Support ID: ${failure.requestId}` : undefined}
        />
      )}
    </DayScreen>
  );
}

function byMonth(workouts: readonly Workout[]): { month: string; items: Workout[] }[] {
  const months = new Map<string, Workout[]>();
  for (const workout of workouts) {
    const month = workout.local_date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), workout]);
  }
  return [...months].map(([month, items]) => ({ month, items }));
}
