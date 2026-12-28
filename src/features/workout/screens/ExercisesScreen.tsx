import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { useTraining } from '../TrainingContext';
import { ExercisePicker } from '../components/ExercisePicker';
import { useCoachFacts } from '../data/useStart';
import { useWorkout } from '../data/useWorkout';
import { MAX_EXERCISES, type PlanDraft, type SessionDraft } from '../logic/draft';
import { collectOwn, type Exercise } from '../logic/exercises';
import { exerciseDraft } from '../logic/planMaker';
import {
  MOST_EXERCISES,
  addExercise,
  goTo,
  hasExerciseKey,
  removeExercise,
} from '../logic/training';
import { workoutRoutes } from '../routes';

/** The same list for the plan and for a workout that is happening. */
export function ExercisesScreen() {
  const { key, to } = useLocalSearchParams<{ key?: string; to?: string }>();
  return to === 'training' ? <ForTraining /> : <ForPlan sessionKey={key} />;
}

function ForPlan({ sessionKey }: { sessionKey?: string }) {
  const { draft } = usePlanDraft();
  const session = draft?.sessions.find((item) => item.key === sessionKey);
  return draft && session ? (
    <PlanPicker draft={draft} session={session} />
  ) : (
    <Redirect href={draft ? workoutRoutes.plan : workoutRoutes.home} />
  );
}
function PlanPicker({ draft, session }: { draft: PlanDraft; session: SessionDraft }) {
  const navigation = useSafeNavigation();
  const { overview } = useWorkout();
  const { updateSession } = usePlanDraft();
  const mine = useMemo(
    () =>
      collectOwn([
        ...draft.sessions.flatMap((item) => item.exercises),
        ...(overview?.recent_workouts ?? []).flatMap((workout) =>
          workout.entries.map((entry) => ({
            key: entry.exercise_key,
            name: entry.exercise_name,
            measure: entry.measure,
          })),
        ),
      ]),
    [draft.sessions, overview],
  );
  const toggle = (exercise: Exercise) =>
    updateSession(session.key, (old) => ({
      ...old,
      exercises: old.exercises.some((item) => item.key === exercise.key)
        ? old.exercises.filter((item) => item.key !== exercise.key)
        : [
            ...old.exercises,
            exerciseDraft(exercise, { experience: draft.experience, unit: draft.unit }),
          ],
    }));
  return (
    <ExercisePicker
      to={session.name}
      chosen={session.exercises.map((exercise) => exercise.key)}
      most={MAX_EXERCISES}
      mine={mine}
      onToggle={toggle}
      onBack={() => navigation.backOrReplace(routes.app.index)}
    />
  );
}

function ForTraining() {
  const navigation = useSafeNavigation();
  const { training, ready, change } = useTraining();
  const { context, mine } = useCoachFacts();
  if (!training) return ready ? <Redirect href={workoutRoutes.home} /> : null;
  const toggle = (exercise: Exercise) =>
    change((now) => {
      if (hasExerciseKey(now, exercise.key)) return removeExercise(now, exercise.key);
      const next = addExercise(now, exercise, context);
      // The first one of an empty workout is where it starts. Later ones wait for their turn.
      return now.exercises.length === 0 ? goTo(next, 0) : next;
    });
  return (
    <ExercisePicker
      to="this workout"
      chosen={training.exercises.map((exercise) => exercise.key)}
      most={MOST_EXERCISES}
      mine={mine}
      onToggle={toggle}
      onBack={() => navigation.backOrReplace(routes.app.index)}
    />
  );
}
