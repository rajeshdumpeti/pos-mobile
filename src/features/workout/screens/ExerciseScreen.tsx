import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  CoachCard,
  DayScreen,
  DayText,
  GlassCard,
  Skeleton,
  SkeletonGroup,
} from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import { Appear } from '../components/Appear';
import { NumbersForm } from '../components/NumbersForm';
import { Action, FailureBanner, PageHeader, Row, RowCard, SectionTitle } from '../components/parts';
import { useFirstUnit, usePlanActions, useWorkout } from '../data/useWorkout';
import { nextStep, pastTimes } from '../logic/coach';
import { isoWeekday, shortDate, weekdayName } from '../logic/dates';
import { areaNames } from '../logic/exercises';
import { bestSet, knownAs } from '../logic/records';
import { setLabel, setSpoken, setsLine } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { PlanExercise, WorkoutOverview } from '../types';

/** One exercise: what comes next and why, and every time it was done. */
export function ExerciseScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { overview, loading } = useWorkout();
  const exercise = overview && key ? knownAs(key, overview) : undefined;
  if (overview && exercise) return <Known exercise={exercise} overview={overview} />;
  if (!loading) return <Redirect href={workoutRoutes.home} />;
  return (
    <DayScreen tabBar={false}>
      <SkeletonGroup accessibilityLabel="Loading this exercise" style={{ gap: 14 }}>
        <Skeleton height={48} radius="summary" />
        <Skeleton height={150} radius="coach" />
        <Skeleton height={220} radius="summary" />
      </SkeletonGroup>
    </DayScreen>
  );
}

function Known({ exercise, overview }: { exercise: PlanExercise; overview: WorkoutOverview }) {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { today } = useWorkout();
  const plan = overview.plan;
  const firstUnit = useFirstUnit(!plan);
  const unit = plan?.weight_unit ?? firstUnit;
  const { run, busy, failure, clearFailure } = usePlanActions();
  const [changing, setChanging] = useState(false);
  const { exercise_key: key, exercise_name: name, measure } = exercise;
  const step = nextStep(exercise, overview, today, unit);
  const times = pastTimes(overview, key);
  const best = bestSet(times);
  const next = { amount: step.amount, loadGrams: step.loadGrams, distanceMeters: null };
  const bestValues = best && {
    amount: best.amount!,
    loadGrams: best.load_grams ?? null,
    distanceMeters: null,
  };
  return (
    <DayScreen tabBar={false} testID="workout-exercise">
      <PageHeader
        title={name}
        line={areaNames[exercise.area]}
        onBack={() => navigation.backOrReplace(routes.app.index)}
      />
      {changing ? null : <FailureBanner failure={failure} />}
      <Appear>
        <CoachCard
          glass
          label="Next time"
          headline={`${setLabel(measure, next, unit)}${measure === 'load_reps' && next.loadGrams ? ' reps' : ''}`}
          reason={step.why}
          actionLabel="Change it"
          actionAccessibilityLabel={`Change ${name} for next time`}
          actionDisabled={busy}
          onAction={() => {
            clearFailure();
            setChanging(true);
          }}
          secondaryActionLabel={step.isChoice ? 'Ask the coach' : undefined}
          secondaryActionAccessibilityLabel="Go back to what the coach says"
          onSecondaryAction={
            step.isChoice && !busy ? () => void run({ type: 'target', key }) : undefined
          }
        />
      </Appear>
      <Appear order={1} style={{ gap: 14 }}>
        <SectionTitle
          title="What you did"
          line={overview.has_more_workouts ? 'In your last 40 workouts' : undefined}
        />
        {times.length > 0 ? (
          <RowCard>
            {times.map(({ workout, entry }, index) => (
              <Row
                key={workout.id}
                title={setsLine(entry.sets, measure, unit)}
                line={`${weekdayName(isoWeekday(workout.local_date))}, ${shortDate(workout.local_date)}`}
                last={index === times.length - 1}
                onPress={() =>
                  router.navigate({ pathname: workoutRoutes.details, params: { id: workout.id } })
                }
              />
            ))}
          </RowCard>
        ) : (
          <GlassCard radius={24} style={{ padding: 16 }}>
            <DayText color="textSecondary">
              Nothing yet. After your first time you see every set here.
            </DayText>
          </GlassCard>
        )}
        {bestValues ? (
          <GlassCard radius={24} style={{ padding: 16 }}>
            <View
              accessible
              accessibilityLabel={`Your best set, ${setSpoken(measure, bestValues, unit)}`}
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}
            >
              <DayText variant="label" style={{ flex: 1, fontSize: 16 }}>
                Your best set
              </DayText>
              <DayText variant="label" style={{ fontSize: 16 }}>
                {setLabel(measure, bestValues, unit)}
              </DayText>
            </View>
          </GlassCard>
        ) : null}
      </Appear>
      <BottomSheet
        visible={changing}
        glass
        dismissOnBackdrop
        accessibilityLabel={`${name}, next time`}
        onRequestClose={() => setChanging(false)}
      >
        <NumbersForm
          key={String(changing)}
          title={`Next time: ${name}`}
          line={step.isChoice ? undefined : `Coach: ${step.why}`}
          exerciseKey={key}
          measure={measure}
          start={next}
          unit={unit}
          withDistance={false}
          saveLabel="Use this"
          busy={busy}
          onSave={(values) =>
            void run({
              type: 'target',
              key,
              values: { target_amount: values.amount, load_grams: values.loadGrams },
            }).then((saved) => saved && setChanging(false))
          }
        />
        <FailureBanner failure={failure} />
        <Action label="Keep it as it is" onPress={() => setChanging(false)} />
      </BottomSheet>
    </DayScreen>
  );
}
