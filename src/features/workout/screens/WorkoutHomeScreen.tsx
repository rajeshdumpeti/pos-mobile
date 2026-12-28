import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl } from 'react-native';
import {
  BottomSheet,
  CoachCard,
  DayScreen,
  DayText,
  RoundButton,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  StateCard,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { LifeTabBar } from '@/features/app-shell/LifeTabBar';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { Appear } from '../components/Appear';
import { DayPlan } from '../components/DayPlan';
import { WeekCard } from '../components/WeekCard';
import { FailureBanner, PageHeader, Row, RowCard } from '../components/parts';
import { useFirstUnit, useWorkout } from '../data/useWorkout';
import { addDays, longDate } from '../logic/dates';
import { draftFromPlan } from '../logic/draft';
import { commonPlans, ownPlan } from '../logic/planMaker';
import { weekOf, type Schedule } from '../logic/schedule';
import { todayCoach } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { WorkoutOverview } from '../types';

export function WorkoutHomeScreen() {
  const navigation = useSafeNavigation();
  const { daylight } = useTheme();
  const router = useRouter();
  const { begin } = usePlanDraft();
  const { overview, schedule, today, loading, failure, offline, off, refresh } = useWorkout();
  if (off) return <Redirect href={routes.app.life} />;
  const plan = overview?.plan;
  const noSignal = offline || failure?.kind === 'offline';
  return (
    <DayScreen
      testID="workout-home"
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={refresh} tintColor={daylight.colors.accent} />
      }
      overlay={<LifeTabBar />}
    >
      <PageHeader
        title="Workout"
        line={longDate(today)}
        onBack={() => navigation.backOrReplace(routes.app.index)}
        trailing={
          plan ? (
            <RoundButton
              icon="edit"
              accessibilityLabel="My plan"
              onPress={() => {
                begin(draftFromPlan(plan));
                router.navigate(workoutRoutes.plan);
              }}
            />
          ) : null
        }
      />
      {overview && schedule ? (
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
          {plan ? <WithPlan overview={overview} schedule={schedule} /> : <Start />}
        </>
      ) : loading ? (
        <SkeletonGroup accessibilityLabel="Loading your workouts" style={{ gap: 14 }}>
          <Skeleton height={150} radius="coach" />
          <Skeleton height={150} radius="summary" />
          <Skeleton height={260} radius="summary" />
        </SkeletonGroup>
      ) : (
        <StateCard
          tone={noSignal ? 'notice' : 'error'}
          icon={noSignal ? 'wifi' : undefined}
          title={noSignal ? 'No signal' : 'We can’t load your workouts'}
          body={
            noSignal
              ? 'Everything you saved is safe. It shows here when you are back online.'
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

/** The first time: one clear question, two ways to answer it. */
function Start() {
  const router = useRouter();
  const { begin } = usePlanDraft();
  const unit = useFirstUnit();
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <Appear>
        <CoachCard
          glass
          label="Coach"
          headline="Let’s set up your training"
          reason="You bring the effort. I remember everything and tell you the next step."
        />
      </Appear>
      <Appear order={1}>
        <RowCard>
          <Row
            icon="sun"
            title="Make me a plan"
            line="Four short questions, one minute"
            onPress={() => router.navigate(workoutRoutes.questions)}
          />
          <Row
            icon="edit"
            tone="success"
            title="I have my own plan"
            line="Add your days and exercises"
            last
            onPress={() => setChoosing(true)}
          />
        </RowCard>
      </Appear>
      <BottomSheet
        visible={choosing}
        accessibilityLabel="Your own plan"
        glass
        dismissOnBackdrop
        onRequestClose={() => setChoosing(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          Your own plan
        </DayText>
        <DayText color="textSecondary">
          Start from a common one and change it, or start empty.
        </DayText>
        <RowCard>
          {commonPlans.map((plan, index) => (
            <Row
              key={plan.code}
              title={plan.title}
              line={plan.line}
              last={index === commonPlans.length - 1}
              onPress={() => {
                begin(ownPlan(plan.code, unit));
                setChoosing(false);
                router.navigate(workoutRoutes.plan);
              }}
            />
          ))}
        </RowCard>
      </BottomSheet>
    </>
  );
}

const days = [
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
] as const;
const away = { yesterday: -1, today: 0, tomorrow: 1 } as const;

function WithPlan({ overview, schedule }: { overview: WorkoutOverview; schedule: Schedule }) {
  const [day, setDay] = useState<keyof typeof away>('today');
  const date = addDays(schedule.today, away[day]);
  return (
    <>
      <Appear>
        <CoachCard glass {...todayCoach(overview, schedule)} />
      </Appear>
      <Appear order={1}>
        <WeekCard week={weekOf(schedule, schedule.today)} today={schedule.today} />
      </Appear>
      <Appear order={2} style={{ marginTop: 4 }}>
        <SegmentedControl options={days} selectedKey={day} onSelect={setDay} />
      </Appear>
      <Appear key={date} order={day === 'today' ? 3 : 0} style={{ gap: 14 }}>
        <DayPlan date={date} overview={overview} schedule={schedule} />
      </Appear>
    </>
  );
}
