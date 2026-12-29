import type {
  DayChoice,
  PlanExercise,
  PlanSession,
  Workout,
  WorkoutEntry,
  WorkoutOverview,
  WorkoutPlan,
} from './types';

/** Synthetic data for tests and previews. Monday January 18, 2027 is "today" in most tests. */
export const ZONE = 'America/New_York';
export const TODAY = '2027-01-18';
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function exerciseFixture(changes: Partial<PlanExercise> = {}): PlanExercise {
  return {
    exercise_key: 'bench_press',
    exercise_name: 'Bench press',
    measure: 'load_reps',
    area: 'chest',
    set_count: 3,
    target_amount: 12,
    start_load_grams: 40_000,
    ...changes,
  };
}

export const sessionFixture = (
  n: number,
  name: string,
  exercises: PlanExercise[] = [exerciseFixture()],
): PlanSession => ({ id: uuid(10 + n), name, exercises });

export function planFixture(changes: Partial<WorkoutPlan> = {}): WorkoutPlan {
  return {
    id: uuid(1),
    source: 'coach',
    goal: 'build_muscle',
    experience: 'some',
    weight_unit: 'kg',
    schedules: [{ from_date: '2027-01-04', weekdays: [1, 3, 5] }],
    sessions: [
      sessionFixture(1, 'Upper body'),
      sessionFixture(2, 'Legs', [
        exerciseFixture({
          exercise_key: 'squat',
          exercise_name: 'Squat',
          area: 'legs',
          target_amount: 10,
          start_load_grams: 50_000,
        }),
      ]),
      sessionFixture(3, 'Full body', [
        exerciseFixture({
          exercise_key: 'plank',
          exercise_name: 'Plank',
          measure: 'seconds',
          area: 'core',
          target_amount: 30,
          start_load_grams: null,
        }),
      ]),
    ],
    rotation_from: '2027-01-04T10:00:00Z',
    version: 1,
    ...changes,
  };
}

export function entryFixture(
  amounts: (number | null)[] = [12, 12, 12],
  load: number | null = 40_000,
  changes: Partial<WorkoutEntry> = {},
): WorkoutEntry {
  return {
    exercise_key: 'bench_press',
    exercise_name: 'Bench press',
    measure: 'load_reps',
    area: 'chest',
    planned_set_count: 3,
    target_amount: 12,
    target_load_grams: load,
    goal_amount: 12,
    is_skipped: false,
    replaces_exercise_key: null,
    replaces_exercise_name: null,
    sets: amounts.map((amount) => ({ amount, load_grams: load, distance_meters: null })),
    ...changes,
  };
}

export function workoutFixture(date: string, changes: Partial<Workout> = {}): Workout {
  return {
    id: uuid(Number(date.replaceAll('-', ''))),
    local_date: date,
    started_at: `${date}T17:00:00Z`,
    finished_at: `${date}T17:45:00Z`,
    plan_session_id: uuid(11),
    plan_session_position: 0,
    name: 'Upper body',
    takes_plan_turn: true,
    note: null,
    entries: [entryFixture()],
    version: 1,
    ...changes,
  };
}

export const choiceFixture = (
  local_date: string,
  choice: DayChoice['choice'],
  changes: Partial<DayChoice> = {},
): DayChoice => ({
  local_date,
  choice,
  decided_at: `${local_date}T15:00:00Z`,
  plan_session_id: null,
  plan_session_position: null,
  ...changes,
});

export const overviewFixture = (changes: Partial<WorkoutOverview> = {}): WorkoutOverview => ({
  contract_version: '1.0',
  has_more_workouts: false,
  local_date: TODAY,
  plan: planFixture(),
  recent_workouts: [],
  day_choices: [],
  rest_notes: [],
  next_targets: [],
  day_setups: [],
  ...changes,
});
