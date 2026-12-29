import type {
  Area,
  Experience,
  Goal,
  Measure,
  SavePlanBody,
  WeightUnit,
  WorkoutPlan,
} from '../types';
import { loadStep } from './exercises';
import { AMOUNT_LIMITS, MAX_LOAD_GRAMS, roundToStep } from './units';

/** The same limits as the server. */
export const MAX_SESSIONS = 7;
export const MAX_EXERCISES = 15;
export const MAX_SETS = 10;
export const NAME_LIMIT = 40;

export type ExerciseDraft = {
  key: string;
  name: string;
  area: Area;
  measure: Measure;
  sets: number;
  target: number;
  /** The first load, or nothing when only the person can know it. */
  loadGrams: number | null;
  /** The coach's guess. It follows a change of unit to a round number. */
  isGuess: boolean;
};
export type SessionDraft = {
  /** For this phone only. */
  key: string;
  /** The server's ID, once saved. */
  id?: string;
  name: string;
  exercises: ExerciseDraft[];
};
export type PlanDraft = {
  /** `again` replaces the current plan and starts at its first workout. */
  mode: 'new' | 'edit' | 'again';
  version?: number;
  source: 'coach' | 'own';
  goal: Goal | null;
  experience: Experience | null;
  unit: WeightUnit;
  weekdays: number[];
  sessions: SessionDraft[];
};

let counter = 0;
export const newKey = () => `draft-${(counter += 1)}`;

export function draftFromPlan(plan: WorkoutPlan): PlanDraft {
  return {
    mode: 'edit',
    version: plan.version,
    source: plan.source,
    goal: plan.goal,
    experience: plan.experience,
    unit: plan.weight_unit,
    weekdays: [...(plan.schedules.at(-1)?.weekdays ?? [])],
    sessions: plan.sessions.map((session) => ({
      key: session.id,
      id: session.id,
      name: session.name,
      exercises: session.exercises.map((exercise) => ({
        key: exercise.exercise_key,
        name: exercise.exercise_name,
        area: exercise.area,
        measure: exercise.measure,
        sets: exercise.set_count,
        target: exercise.target_amount,
        loadGrams: exercise.start_load_grams ?? null,
        isGuess: false,
      })),
    })),
  };
}

export const toggleWeekday = (weekdays: readonly number[], day: number) =>
  weekdays.includes(day)
    ? weekdays.filter((item) => item !== day)
    : [...weekdays, day].sort((a, b) => a - b);

/** Only the coach's guesses become round numbers again. What a person typed is never changed. */
export function changeUnit(draft: PlanDraft, unit: WeightUnit): PlanDraft {
  return {
    ...draft,
    unit,
    sessions: draft.sessions.map((session) => ({
      ...session,
      exercises: session.exercises.map((exercise) =>
        exercise.isGuess && exercise.loadGrams !== null
          ? {
              ...exercise,
              loadGrams: roundToStep(exercise.loadGrams, loadStep(exercise.key, unit), unit),
            }
          : exercise,
      ),
    })),
  };
}

/** "Workout C": the first letter that is still free. */
export function nextSessionName(sessions: readonly SessionDraft[]): string {
  const used = new Set(sessions.map((session) => session.name.trim().toLowerCase()));
  const letter = [...'ABCDEFGH'].find((item) => !used.has(`workout ${item.toLowerCase()}`));
  return `Workout ${letter ?? 'A'}`;
}

/** What is still missing before a plan can be saved, in the order the screen shows it. */
export function planProblem(draft: PlanDraft): string | undefined {
  if (draft.weekdays.length === 0) return 'Choose at least one training day.';
  if (draft.sessions.length === 0) return 'Add at least one workout.';
  const unnamed = draft.sessions.find((session) => !session.name.trim());
  if (unnamed) return 'Give every workout a name.';
  const empty = draft.sessions.find((session) => session.exercises.length === 0);
  if (empty) return `Add an exercise to ${empty.name.trim()}, or remove it.`;
  return undefined;
}

/** One minute of walking is about 100 steps, one set with its rest about two and a half. */
const minutesOf = ({ measure, target }: { measure: Measure; target: number }) =>
  measure === 'minutes' ? target : measure === 'steps' ? target / 100 : 2.6;

/** About how long it takes, rounded to 5 minutes. Always shown as "about". */
export function aboutMinutes(
  exercises: readonly { measure: Measure; sets: number; target: number }[],
): number {
  const total = exercises.reduce((sum, item) => sum + item.sets * minutesOf(item), 0);
  return Math.max(5, Math.round(total / 5) * 5);
}

export function exerciseProblem(exercise: ExerciseDraft): string | undefined {
  const limit = AMOUNT_LIMITS[exercise.measure];
  if (!Number.isInteger(exercise.sets) || exercise.sets < 1 || exercise.sets > MAX_SETS)
    return `Use 1 to ${MAX_SETS} sets.`;
  if (!Number.isInteger(exercise.target) || exercise.target < 1 || exercise.target > limit)
    return `Use a whole number from 1 to ${limit}.`;
  if (
    exercise.loadGrams !== null &&
    (exercise.loadGrams < 0 || exercise.loadGrams > MAX_LOAD_GRAMS)
  )
    return 'That weight is too high.';
  return undefined;
}

export function planBody(draft: PlanDraft, timezone: string): SavePlanBody {
  return {
    timezone,
    expected_version: draft.version ?? null,
    start_over: draft.mode === 'again',
    source: draft.source,
    goal: draft.goal,
    experience: draft.experience,
    weight_unit: draft.unit,
    weekdays: draft.weekdays,
    sessions: draft.sessions.map((session) => ({
      ...(session.id && draft.mode === 'edit' ? { id: session.id } : {}),
      name: session.name.trim(),
      exercises: session.exercises.map((exercise) => ({
        exercise_key: exercise.key,
        exercise_name: exercise.name,
        measure: exercise.measure,
        area: exercise.area,
        set_count: exercise.sets,
        target_amount: exercise.target,
        start_load_grams: exercise.measure === 'load_reps' ? exercise.loadGrams : null,
      })),
    })),
  };
}
