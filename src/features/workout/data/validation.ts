import { z } from 'zod';
import { ApiError } from '@/api';
import type { Workout, WorkoutOverview, WorkoutPage } from '../types';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const instant = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const id = z.uuid();
const key = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);
const name = z.string().min(1).max(80);
const measure = z.enum(['load_reps', 'reps', 'seconds', 'minutes', 'steps']);
const area = z.enum(['chest', 'back', 'shoulders', 'legs', 'arms', 'core', 'cardio', 'other']);
const whole = z.number().int().min(0);
const count = z.number().int().min(1);
const load = whole.nullable();

const plan = z.object({
  id,
  source: z.enum(['coach', 'own']),
  goal: z.enum(['build_muscle', 'get_stronger', 'lose_weight', 'stay_healthy']).nullable(),
  experience: z.enum(['new', 'some', 'regular']).nullable(),
  weight_unit: z.enum(['kg', 'lb']),
  schedules: z
    .array(z.object({ from_date: date, weekdays: z.array(z.number().int().min(1).max(7)).min(1) }))
    .min(1),
  sessions: z
    .array(
      z.object({
        id,
        name,
        exercises: z
          .array(
            z.object({
              exercise_key: key,
              exercise_name: name,
              measure,
              area,
              set_count: count,
              target_amount: count,
              start_load_grams: load,
            }),
          )
          .min(1),
      }),
    )
    .min(1),
  rotation_from: instant,
  version: count,
});
const workout = z.object({
  id,
  name,
  local_date: date,
  started_at: instant,
  finished_at: instant,
  note: z.string().nullable(),
  plan_session_id: id.nullable(),
  plan_session_position: whole.nullable(),
  takes_plan_turn: z.boolean(),
  entries: z.array(
    z.object({
      exercise_key: key,
      exercise_name: name,
      measure,
      area,
      planned_set_count: whole,
      target_amount: count,
      target_load_grams: load,
      goal_amount: count,
      is_skipped: z.boolean(),
      replaces_exercise_key: key.nullable(),
      replaces_exercise_name: name.nullable(),
      sets: z.array(
        z.object({ amount: whole.nullable(), load_grams: load, distance_meters: whole.nullable() }),
      ),
    }),
  ),
  version: count,
});
const overview = z.object({
  contract_version: z.literal('1.0'),
  local_date: date,
  plan: plan.nullable(),
  recent_workouts: z.array(workout),
  has_more_workouts: z.boolean(),
  day_choices: z.array(
    z.object({
      local_date: date,
      choice: z.enum(['added', 'moved', 'skipped']),
      plan_session_id: id.nullable(),
      plan_session_position: whole.nullable(),
      decided_at: instant,
    }),
  ),
  rest_notes: z.array(
    z.object({
      local_date: date,
      feeling: z.enum(['fresh', 'a_bit_sore', 'very_sore']).nullable(),
      note: z.string().nullable(),
    }),
  ),
  next_targets: z.array(
    z.object({ exercise_key: key, target_amount: count, load_grams: load, set_at: instant }),
  ),
  day_setups: z
    .array(
      z.object({
        local_date: date,
        plan_session_id: id.nullable(),
        start_time: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .nullable(),
        exercises: z.array(
          z.object({
            exercise_key: key,
            exercise_name: name,
            measure,
            area,
            change: z.enum(['added', 'changed', 'left_out']),
            set_count: count,
            target_amount: count,
            load_grams: load,
            set_amounts: z.array(count).min(1).nullable(),
          }),
        ),
        set_at: instant,
      }),
    )
    .optional(),
});

export function requireWorkout(value: unknown): Workout {
  const parsed = workout.safeParse(value);
  if (!parsed.success) throw new ApiError('invalidResponse', 'The workout is not valid.');
  return parsed.data;
}

const page = z.object({
  items: z.array(workout),
  next_cursor: z.string().min(1).nullable(),
  has_more: z.boolean(),
});
export function requirePage(value: unknown): WorkoutPage {
  const parsed = page.safeParse(value);
  if (!parsed.success) throw new ApiError('invalidResponse', 'The workouts are not valid.');
  return parsed.data;
}

/** An answer that is not what we agreed on is an error, never half a plan on the screen. */
export function requireOverview(value: unknown): WorkoutOverview {
  const parsed = overview.safeParse(value);
  if (!parsed.success) throw new ApiError('invalidResponse', 'The workout response is not valid.');
  return parsed.data;
}
