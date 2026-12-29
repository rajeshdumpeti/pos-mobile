import { localDate } from '@/features/today/time';
import type {
  Area,
  DayExercise,
  DaySession,
  Experience,
  Goal,
  Measure,
  PlanExercise,
  SaveWorkoutBody,
  WeightUnit,
  Workout,
  WorkoutOverview,
  WorkoutPlan,
} from '../types';
import { nextStep } from './coach';
import { exercises as knownExercises, startLoad, type Exercise } from './exercises';
import { FIRST_AMOUNTS, isOneGo } from './units';

/**
 * A workout while it is happening. Plain facts and pure functions: every tap makes a new value that
 * is written to the phone at once, so a closed app, an empty battery or a gym without a signal
 * never costs a set.
 */
export type TrainingSet = {
  amount: number;
  /** Nothing when the weight is not known yet, or the exercise has none. */
  loadGrams: number | null;
  distanceMeters: number | null;
  done: boolean;
  /** The person changed the weight here, so an earlier set never overwrites it. */
  own: boolean;
};
export type LastSet = Pick<TrainingSet, 'amount' | 'loadGrams' | 'distanceMeters'>;
export type TrainingExercise = {
  key: string;
  name: string;
  measure: Measure;
  area: Area;
  plannedSets: number;
  target: number;
  targetLoad: number | null;
  /** What the plan works up to. */
  goal: number;
  why: string;
  /** What was really done last time, set by set. */
  last: LastSet[];
  skipped: boolean;
  replaces: { key: string; name: string } | null;
  sets: TrainingSet[];
};
export type Training = {
  id: string;
  name: string;
  sessionId: string | null;
  /** It is the plan's next workout, so finishing it moves the plan on. */
  takesTurn: boolean;
  unit: WeightUnit;
  startedAt: number;
  localDate: string;
  /** The exercise on the screen. */
  at: number;
  exercises: TrainingExercise[];
  restUntil: number | null;
  restSeconds: number;
  /** When the last set was done. Finishing much later does not make the workout longer. */
  lastSetAt: number | null;
};

/** The same limits as the server. */
export const MOST_EXERCISES = 30;
export const MOST_SETS = 20;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const REST_CHOICES = [0, 60, 90, 120, 180] as const;
/** Heavy sets need longer. Everybody can change it. */
export const usualRest = (goal: Goal | null | undefined) => (goal === 'get_stronger' ? 120 : 90);

type Facts = Pick<WorkoutOverview, 'recent_workouts' | 'next_targets'>;
type Context = { facts: Facts; today: string; unit: WeightUnit };

function open(
  exercise: DayExercise,
  { facts, today, unit }: Context,
  replaces: TrainingExercise['replaces'] = null,
): TrainingExercise {
  const step = nextStep(exercise, facts, today, unit);
  const { today: own } = exercise;
  return {
    key: exercise.exercise_key,
    name: exercise.exercise_name,
    measure: exercise.measure,
    area: exercise.area,
    // Added for one day: the server keeps "planned 0 sets", so it can never look like a missed plan.
    plannedSets: own?.added ? 0 : exercise.set_count,
    target: step.amount,
    targetLoad: step.loadGrams,
    goal: exercise.target_amount,
    why: step.why,
    last: (step.last?.entry.sets ?? []).flatMap((set) =>
      set.amount === null
        ? []
        : [
            {
              amount: set.amount,
              loadGrams: set.load_grams ?? null,
              distanceMeters: set.distance_meters ?? null,
            },
          ],
    ),
    skipped: false,
    replaces,
    sets: Array.from({ length: exercise.set_count }, (_, index) =>
      freshSet(own?.amounts?.[index] ?? step.amount, step.loadGrams),
    ),
  };
}
const freshSet = (amount: number, loadGrams: number | null): TrainingSet => ({
  amount,
  loadGrams,
  distanceMeters: null,
  done: false,
  own: false,
});

/** An exercise that is not in the plan, sized like the coach would. */
export function asPlanned(
  exercise: Exercise,
  { unit, experience = null }: { unit: WeightUnit; experience?: Experience | null },
  size: { sets?: number; target?: number } = {},
): PlanExercise {
  const { key, measure } = exercise;
  return {
    exercise_key: key,
    exercise_name: exercise.name,
    measure,
    area: exercise.area,
    set_count: size.sets ?? (isOneGo(measure) ? 1 : 3),
    target_amount: size.target ?? FIRST_AMOUNTS[measure],
    start_load_grams: startLoad(key, experience, unit),
  };
}

export type Start = Context & {
  id: string;
  now: number;
  zone: string;
  restSeconds: number;
  takesTurn: boolean;
};
/** A workout to start: a session of the plan, or without an ID something of the person's own. */
export type ToStart = Pick<DaySession, 'name' | 'exercises'> & { id?: string };
/** Starts a workout of the plan, or an empty one to fill at the gym. */
export function begin(session: ToStart | undefined, start: Start): Training {
  return {
    id: start.id,
    name: session?.name ?? 'Workout',
    sessionId: session?.id ?? null,
    takesTurn: Boolean(session?.id) && start.takesTurn,
    unit: start.unit,
    startedAt: start.now,
    localDate: localDate(new Date(start.now), start.zone),
    at: 0,
    exercises: (session?.exercises ?? []).map((exercise) => open(exercise, start)),
    restUntil: null,
    restSeconds: start.restSeconds,
    lastSetAt: null,
  };
}

/* ---------- reading ---------- */
export const openSet = (exercise: TrainingExercise) =>
  exercise.skipped ? -1 : exercise.sets.findIndex((set) => !set.done);
export const isFinished = (exercise: TrainingExercise) => openSet(exercise) < 0;
/** The next exercise with something left: first the ones after this one, then the ones before. */
export function nextOpen(training: Training, from = training.at): number {
  const { exercises } = training;
  const after = exercises.findIndex((item, index) => index > from && !isFinished(item));
  return after >= 0 ? after : exercises.findIndex((item) => !isFinished(item));
}
export function counts(training: Training) {
  const sets = training.exercises.flatMap((item) =>
    item.skipped ? item.sets.filter((set) => set.done) : item.sets,
  );
  const done = sets.filter((set) => set.done).length;
  return { done, all: sets.length, left: sets.length - done };
}

/* ---------- changing ---------- */
const withExercise = (
  training: Training,
  index: number,
  change: (exercise: TrainingExercise) => TrainingExercise,
): Training => ({
  ...training,
  exercises: training.exercises.map((item, i) => (i === index ? change(item) : item)),
});
export const goTo = (training: Training, index: number): Training =>
  training.exercises[index] ? { ...training, at: index } : training;

export type SetValues = Pick<TrainingSet, 'amount' | 'loadGrams' | 'distanceMeters'>;
/** Changes the numbers of one set. A new weight also goes to the sets that come after it. */
export function changeSet(training: Training, index: number, values: SetValues): Training {
  return withExercise(training, training.at, (exercise) => {
    const before = exercise.sets[index];
    if (!before) return exercise;
    const heavier = before.loadGrams !== values.loadGrams;
    return {
      ...exercise,
      sets: exercise.sets.map((set, i) =>
        i === index
          ? { ...set, ...values, own: set.own || heavier }
          : heavier && i > index && !set.done && !set.own
            ? { ...set, loadGrams: values.loadGrams }
            : set,
      ),
    };
  });
}

export function setDone(training: Training, index: number, done: boolean, now: number): Training {
  const { at } = training;
  const next = withExercise(training, at, (exercise) => ({
    ...exercise,
    skipped: false,
    sets: exercise.sets.map((set, i) => (i === index ? { ...set, done } : set)),
  }));
  if (!done) return { ...next, restUntil: null };
  const exercise = next.exercises[at]!;
  // No rest after a run or a ride, and none when everything is done.
  const rests = training.restSeconds > 0 && !isOneGo(exercise.measure) && nextOpen(next, at) >= 0;
  return {
    ...next,
    lastSetAt: now,
    restUntil: rests ? now + training.restSeconds * 1000 : null,
  };
}
export const addSet = (training: Training): Training =>
  withExercise(training, training.at, (exercise) => {
    const last = exercise.sets.at(-1);
    if (exercise.sets.length >= MOST_SETS) return exercise;
    return {
      ...exercise,
      skipped: false,
      sets: [
        ...exercise.sets,
        freshSet(last?.amount ?? exercise.target, last?.loadGrams ?? exercise.targetLoad),
      ],
    };
  });
export const removeSet = (training: Training, index: number): Training =>
  withExercise(training, training.at, (exercise) =>
    exercise.sets.length > 1
      ? { ...exercise, sets: exercise.sets.filter((_, i) => i !== index) }
      : exercise,
  );

/** Left out for today. What was done before stays. */
export function skip(training: Training): Training {
  const next = withExercise(training, training.at, (item) => ({ ...item, skipped: true }));
  const go = nextOpen(next);
  return { ...next, at: go >= 0 ? go : next.at, restUntil: null };
}

/** Other exercises for the same part of the body, the ones that count the same way first. */
export function swapChoices(
  training: Training,
  mine: readonly Exercise[] = [],
  most = 6,
): Exercise[] {
  const now = training.exercises[training.at];
  if (!now) return [];
  const here = new Set(training.exercises.map((item) => item.key));
  return [...knownExercises, ...mine]
    .filter((item) => item.area === now.area && !here.has(item.key))
    .sort((a, b) => Number(b.measure === now.measure) - Number(a.measure === now.measure))
    .slice(0, most);
}
/** Another exercise instead of this one. Sets that were already done stay with the first one. */
export function swap(
  training: Training,
  exercise: Exercise,
  context: Context & { experience?: Experience | null },
): Training {
  const now = training.exercises[training.at]!;
  const done = now.sets.filter((set) => set.done);
  if (done.length > 0 && training.exercises.length >= MOST_EXERCISES) return training;
  const instead = open(
    asPlanned(exercise, context, {
      sets: Math.max(1, now.sets.length - done.length),
      ...(exercise.measure === now.measure ? { target: now.goal } : {}),
    }),
    context,
    // Swapped twice: the plan's own exercise is still the one that was replaced.
    now.replaces ?? { key: now.key, name: now.name },
  );
  const exercises = [...training.exercises];
  if (done.length > 0) exercises.splice(training.at, 1, { ...now, sets: done }, instead);
  else exercises[training.at] = instead;
  return {
    ...training,
    exercises,
    at: done.length > 0 ? training.at + 1 : training.at,
    restUntil: null,
  };
}

export const hasExerciseKey = (training: Training, key: string) =>
  training.exercises.some((item) => item.key === key);
export function addExercise(
  training: Training,
  exercise: Exercise,
  context: Context & { experience?: Experience | null },
): Training {
  if (training.exercises.length >= MOST_EXERCISES || hasExerciseKey(training, exercise.key))
    return training;
  return {
    ...training,
    // Not planned: the server keeps "planned 0 sets", so it can never look like a missed plan.
    exercises: [
      ...training.exercises,
      { ...open(asPlanned(exercise, context), context), plannedSets: 0 },
    ],
  };
}
/** Takes an exercise out again. One with finished sets always stays. */
export function removeExercise(training: Training, key: string): Training {
  const index = training.exercises.findIndex((item) => item.key === key);
  if (index < 0 || training.exercises[index]!.sets.some((set) => set.done)) return training;
  const exercises = training.exercises.filter((_, i) => i !== index);
  const at = training.at > index ? training.at - 1 : training.at;
  return { ...training, exercises, at: Math.max(0, Math.min(at, exercises.length - 1)) };
}

/* ---------- the rest between sets ---------- */
export const longerRest = (training: Training, now: number, seconds = 30): Training =>
  training.restUntil === null
    ? training
    : { ...training, restUntil: Math.max(training.restUntil, now) + seconds * 1000 };
export const endRest = (training: Training): Training => ({ ...training, restUntil: null });
export function changeRest(training: Training, restSeconds: number, now: number): Training {
  const resting = training.restUntil !== null && training.restUntil > now;
  const from = (training.restUntil ?? 0) - training.restSeconds * 1000;
  return {
    ...training,
    restSeconds,
    restUntil: resting && restSeconds > 0 ? from + restSeconds * 1000 : null,
  };
}

/* ---------- finishing ---------- */
export type WorkoutBody = Omit<SaveWorkoutBody, 'timezone' | 'expected_version'>;

/** What the server stores. A set that was not done has no numbers: unknown is never zero. */
export function finish(training: Training, now: number): WorkoutBody {
  const { startedAt, lastSetAt } = training;
  // Forgotten and finished the next morning: the workout ended with its last set.
  const ended = lastSetAt !== null && now - lastSetAt > HOUR ? lastSetAt : now;
  const finishedAt = Math.min(startedAt + DAY, Math.max(startedAt, ended));
  return {
    name: training.name,
    local_date: training.localDate,
    started_at: new Date(startedAt).toISOString(),
    finished_at: new Date(finishedAt).toISOString(),
    note: null,
    plan_session_id: training.sessionId,
    takes_plan_turn: training.takesTurn,
    entries: training.exercises.map((item) => ({
      exercise_key: item.key,
      exercise_name: item.name,
      measure: item.measure,
      area: item.area,
      planned_set_count: item.plannedSets,
      target_amount: item.target,
      target_load_grams: item.targetLoad,
      goal_amount: item.goal,
      is_skipped: item.skipped,
      replaces_exercise_key: item.replaces?.key ?? null,
      replaces_exercise_name: item.replaces?.name ?? null,
      sets: item.sets.map((set) =>
        set.done
          ? {
              amount: set.amount,
              load_grams: item.measure === 'load_reps' ? set.loadGrams : null,
              distance_meters: item.measure === 'minutes' ? set.distanceMeters : null,
            }
          : { amount: null, load_grams: null, distance_meters: null },
      ),
    })),
  };
}

/** A workout that waits for the signal, in the same shape as a saved one. */
export type Unsent = {
  id: string;
  body: WorkoutBody;
  /** It is on the server already, and this is a correction of that version. */
  version?: number;
  /** Why the server did not take it. Without one it only waits for the signal. */
  refused?: string;
};
export function asWorkout({ id, body }: Unsent, plan: WorkoutPlan | null): Workout {
  const position = plan?.sessions.findIndex((session) => session.id === body.plan_session_id) ?? -1;
  return {
    id,
    name: body.name,
    local_date: body.local_date,
    started_at: body.started_at,
    finished_at: body.finished_at,
    note: body.note ?? null,
    plan_session_id: position < 0 ? null : (body.plan_session_id ?? null),
    plan_session_position: position < 0 ? null : position,
    takes_plan_turn: position >= 0 && Boolean(body.takes_plan_turn),
    entries: body.entries.map((entry) => ({
      ...entry,
      target_load_grams: entry.target_load_grams ?? null,
      is_skipped: entry.is_skipped ?? false,
      replaces_exercise_key: entry.replaces_exercise_key ?? null,
      replaces_exercise_name: entry.replaces_exercise_name ?? null,
      sets: entry.sets.map((set) => ({
        amount: set.amount,
        load_grams: set.load_grams ?? null,
        distance_meters: set.distance_meters ?? null,
      })),
    })),
    version: 0,
  };
}
/** A saved workout as it goes back to the server, for example with a note. */
export const asBody = (workout: Workout): WorkoutBody => ({
  name: workout.name,
  local_date: workout.local_date,
  started_at: workout.started_at,
  finished_at: workout.finished_at,
  note: workout.note,
  plan_session_id: workout.plan_session_id,
  // Its session may be gone from the plan. The server keeps the turn it took by itself.
  takes_plan_turn: workout.takes_plan_turn && workout.plan_session_id !== null,
  entries: workout.entries,
});
/** A correction never changes whose turn it was. */
const corrected = (workout: Workout, saved?: Workout): Workout =>
  saved
    ? {
        ...workout,
        plan_session_id: saved.plan_session_id,
        plan_session_position: saved.plan_session_position,
        takes_plan_turn: saved.takes_plan_turn,
        version: saved.version,
      }
    : workout;
/** The coach and the plan count a waiting workout like any other, also without a signal. */
export function withUnsent(overview: WorkoutOverview, unsent: readonly Unsent[]): WorkoutOverview {
  if (unsent.length === 0) return overview;
  const waiting = new Set(unsent.map((item) => item.id));
  const saved = new Map(overview.recent_workouts.map((workout) => [workout.id, workout]));
  return {
    ...overview,
    recent_workouts: [
      ...unsent.map((item) => corrected(asWorkout(item, overview.plan), saved.get(item.id))),
      ...overview.recent_workouts.filter((workout) => !waiting.has(workout.id)),
    ].sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at)),
  };
}
