import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { randomId } from '@/lib/ids/randomId';
import { useTraining } from '../TrainingContext';
import { begin, usualRest, type ToStart, type Training } from '../logic/training';
import { collectOwn, type Exercise } from '../logic/exercises';
import { workoutRoutes } from '../routes';
import { useFirstUnit, useWorkout } from './useWorkout';

const noHistory = { recent_workouts: [], next_targets: [] };

/** What the coach knows while someone trains. Without a signal, that is what was read before. */
export function useCoachFacts() {
  const { overview } = useWorkout();
  const { training } = useTraining();
  const plan = overview?.plan;
  const firstUnit = useFirstUnit(Boolean(overview) && !plan && !training);
  const context = {
    facts: overview ?? noHistory,
    today: localDate(new Date(), resolveTimeZone() ?? 'UTC'),
    unit: training?.unit ?? plan?.weight_unit ?? firstUnit,
    experience: plan?.experience ?? null,
  };
  /** The person's own exercises, from the plan and from every workout. */
  const mine = useMemo<Exercise[]>(
    () =>
      collectOwn(
        [
          ...(plan?.sessions ?? []).flatMap((session) => session.exercises),
          ...(overview?.recent_workouts ?? []).flatMap((workout) => workout.entries),
        ].map((item) => ({
          key: item.exercise_key,
          name: item.exercise_name,
          measure: item.measure,
        })),
      ),
    [overview, plan],
  );
  return { context, mine, goal: plan?.goal };
}

/** Starts a workout of the plan, one of the person's own or an empty one, and opens the gym screen. */
export function useStart() {
  const router = useRouter();
  const { start, restSeconds } = useTraining();
  const { schedule } = useWorkout();
  const { context, goal } = useCoachFacts();
  return (session?: ToStart, fill: (training: Training) => Training = (one) => one) => {
    const training = begin(session, {
      ...context,
      id: randomId(),
      now: Date.now(),
      zone: resolveTimeZone() ?? 'UTC',
      restSeconds: restSeconds ?? usualRest(goal),
      takesTurn: Boolean(session?.id) && session?.id === schedule?.turn?.id,
    });
    start(fill(training));
    router.navigate(workoutRoutes.training);
  };
}
