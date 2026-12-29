import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import {
  BottomSheet,
  CoachCard,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  RoundButton,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  StateCard,
  Toast,
  useFloatingChrome,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { LifeTabBar } from '@/features/app-shell/LifeTabBar';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { useTraining } from '../TrainingContext';
import { useTellCoach } from '../tell/TellCoachContext';
import { AddSomething } from '../components/AddSomething';
import { Appear } from '../components/Appear';
import { DayPlan } from '../components/DayPlan';
import { SomethingElse } from '../components/SomethingElse';
import { TodayCoach } from '../components/TodayCoach';
import type { DayUndo } from '../data/useDayChoices';
import { TrainingToast } from '../components/TrainingToast';
import { Waiting } from '../components/Waiting';
import { WeekCard } from '../components/WeekCard';
import { Action, FailureBanner, PageHeader, Row, RowCard, Tile } from '../components/parts';
import { Touch } from '../components/Touch';
import { WeekStrip, type StripDay } from '../components/WeekStrip';
import { useStart } from '../data/useStart';
import { useFirstUnit, usePlanActions, useWorkout } from '../data/useWorkout';
import { addDays, longDate } from '../logic/dates';
import { draftFromPlan } from '../logic/draft';
import { commonPlans, commonWeek, ownPlan } from '../logic/planMaker';
import { weekOf, type Schedule } from '../logic/schedule';
import { goingLine } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { WorkoutOverview } from '../types';

export function WorkoutHomeScreen() {
  const navigation = useSafeNavigation();
  const { daylight } = useTheme();
  const router = useRouter();
  const { begin } = usePlanDraft();
  const { overview, schedule, today, loading, failure, offline, off, refresh } = useWorkout();
  const { unsent, forgetUndo } = useTraining();
  const coach = useTellCoach();
  const chrome = useFloatingChrome();
  const { run, failure: undoFailure } = usePlanActions();
  const [dayUndo, setDayUndo] = useState<DayUndo & { id: number }>();
  const changed = (undo: DayUndo) => {
    forgetUndo();
    setDayUndo((old) => ({ ...undo, id: (old?.id ?? 0) + 1 }));
  };
  if (off) return <Redirect href={routes.app.life} />;
  const plan = overview?.plan;
  // Always in the same place, whatever the day holds.
  const canTell = coach.can;
  const toastBottom = canTell ? chrome.actionsBottom + 66 : 92;
  const noSignal = offline || failure?.kind === 'offline';
  return (
    <DayScreen
      testID="workout-home"
      floatingActions={canTell}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={refresh} tintColor={daylight.colors.accent} />
      }
      overlay={
        <>
          {dayUndo ? (
            <Toast
              key={dayUndo.id}
              visible
              message={dayUndo.text}
              actionLabel="Undo"
              onAction={() => {
                setDayUndo(undefined);
                void run({ type: 'days', changes: dayUndo.changes });
              }}
              onDismiss={() => setDayUndo(undefined)}
              duration={6000}
              bottom={toastBottom}
            />
          ) : (
            <TrainingToast bottom={toastBottom} />
          )}
          {canTell ? (
            <View
              style={{
                position: 'absolute',
                left: daylight.spacing.screen,
                right: daylight.spacing.screen,
                bottom: chrome.actionsBottom,
                borderRadius: 27,
                ...daylight.elevation.float,
              }}
            >
              <Action kind="primary" icon="mic" label="Tell your coach" onPress={coach.open} />
            </View>
          ) : null}
          <LifeTabBar />
        </>
      }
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
          {/* With a workout waiting, its own line already says that there is no signal. */}
          {noSignal && unsent.length > 0 ? null : (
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
          )}
          <Waiting />
          <FailureBanner failure={undoFailure} />
          {plan ? (
            <WithPlan overview={overview} schedule={schedule} onChanged={changed} />
          ) : (
            <Start hasHistory={overview.recent_workouts.length > 0} />
          )}
        </>
      ) : loading ? (
        <SkeletonGroup accessibilityLabel="Loading your workouts" style={{ gap: 14 }}>
          <Skeleton height={150} radius="coach" />
          <Skeleton height={150} radius="summary" />
          <Skeleton height={260} radius="summary" />
        </SkeletonGroup>
      ) : (
        <>
          <Waiting />
          <Going />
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
          {noSignal ? <FreeWorkout /> : null}
        </>
      )}
    </DayScreen>
  );
}

/** The first time: one clear question, two ways to answer it. */
function Start({ hasHistory }: { hasHistory: boolean }) {
  const router = useRouter();
  const { begin } = usePlanDraft();
  const unit = useFirstUnit();
  const [choosing, setChoosing] = useState(false);
  const { training } = useTraining();
  return (
    <>
      <Going />
      <Appear>
        <CoachCard
          glass
          label="Coach"
          headline="Let’s set up your training"
          reason="You bring the effort. I remember everything and tell you the next step."
          actionLabel="Make me a plan"
          onAction={() => router.navigate(workoutRoutes.questions)}
        />
      </Appear>
      <Appear order={1}>
        <RowCard>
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
      {training ? null : (
        <Appear order={2} style={{ gap: 14 }}>
          <FreeWorkout />
          <AddSomething date="" />
        </Appear>
      )}
      {hasHistory ? (
        <RowCard>
          <Row
            icon="clock"
            tone="quiet"
            title="History"
            line="Every workout you did"
            last
            onPress={() => router.navigate(workoutRoutes.history)}
          />
        </RowCard>
      ) : null}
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
        <DayText color="textSecondary">Pick one. You can change everything.</DayText>
        {commonPlans.map((plan) => {
          const week = commonWeek(plan.code);
          return (
            <CommonPlanCard
              key={plan.code}
              title={plan.title}
              line={plan.line}
              week={week}
              onPress={() => {
                begin(ownPlan(plan.code, unit));
                setChoosing(false);
                router.navigate(workoutRoutes.plan);
              }}
            />
          );
        })}
      </BottomSheet>
    </>
  );
}

/** One way to start: its name, how often, and what its week looks like. */
function CommonPlanCard({
  title,
  line,
  week,
  onPress,
}: {
  title: string;
  line: string;
  week: readonly StripDay[];
  onPress: () => void;
}) {
  return (
    <GlassCard radius={22}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${line}`}
        onPress={onPress}
        radius={22}
        style={{ padding: 14, gap: 12 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Tile
            icon={week.length ? 'dumbbell' : 'plus'}
            tone={week.length ? week[0]!.look : 'quiet'}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
              {title}
            </DayText>
            <DayText variant="support" color="textSecondary">
              {line}
            </DayText>
          </View>
          <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
        </View>
        {week.length ? <WeekStrip days={week} /> : null}
      </Touch>
    </GlassCard>
  );
}

/** The workout that is going on. One tap brings you back to the same set. */
function Going() {
  const router = useRouter();
  const { training } = useTraining();
  if (!training) return null;
  return (
    <CoachCard
      glass
      label="Going on"
      headline={training.name}
      reason={
        training.exercises.length
          ? `${goingLine(training)}. Your numbers are saved, go on when you like.`
          : 'Nothing in it yet. Choose your first exercise.'
      }
      actionLabel="Continue"
      actionAccessibilityLabel={`Continue ${training.name}`}
      onAction={() => router.navigate(workoutRoutes.training)}
    />
  );
}
/** Without a plan, or without a signal to read it: a workout can still be logged. */
function FreeWorkout() {
  const start = useStart();
  const { ready, training } = useTraining();
  return ready && !training ? (
    <RowCard>
      <Row
        icon="dumbbell"
        tone="quiet"
        title="Just log a workout"
        line="Pick your exercises as you go"
        last
        onPress={() => start()}
      />
    </RowCard>
  ) : null;
}

const days = [
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
] as const;
const away = { yesterday: -1, today: 0, tomorrow: 1 } as const;

function WithPlan({
  overview,
  schedule,
  onChanged,
}: {
  overview: WorkoutOverview;
  schedule: Schedule;
  onChanged: (undo: DayUndo) => void;
}) {
  const [day, setDay] = useState<keyof typeof away>('today');
  const date = addDays(schedule.today, away[day]);
  const { training, ready } = useTraining();
  const router = useRouter();
  return (
    <>
      <Appear style={{ gap: 14 }}>
        {training ? (
          <Going />
        ) : (
          <TodayCoach overview={overview} schedule={schedule} onChanged={onChanged} />
        )}
      </Appear>
      <Appear order={1}>
        <WeekCard
          week={weekOf(schedule, schedule.today)}
          today={schedule.today}
          onDay={(one) => router.navigate({ pathname: workoutRoutes.day, params: { date: one } })}
          onHistory={() => router.navigate(workoutRoutes.history)}
        />
      </Appear>
      <Appear order={2} style={{ marginTop: 4 }}>
        <SegmentedControl options={days} selectedKey={day} onSelect={setDay} />
      </Appear>
      <Appear key={date} order={day === 'today' ? 3 : 0} style={{ gap: 14 }}>
        <DayPlan date={date} overview={overview} schedule={schedule} />
      </Appear>
      {schedule.plan && ready && !training ? <SomethingElse plan={schedule.plan} /> : null}
    </>
  );
}
