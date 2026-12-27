import { z } from 'zod';
import { ApiError } from '@/api';
import type { Program, ProgramsOverview, ProgramWeek } from '../types';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const id = z.uuid();
const kind = z.enum([
  'sleep',
  'workout',
  'food',
  'walk',
  'read',
  'calm',
  'phone',
  'water',
  'other',
]);
const status = z.enum(['upcoming', 'active', 'paused', 'finished', 'ended']);
const result = z.enum(['upcoming', 'in_progress', 'completed', 'not_completed', 'paused', 'ended']);
const mood = z.enum(['good', 'okay', 'low']);

const habit = z.object({
  id,
  name: z.string().min(1).max(40),
  kind,
  target_kind: z.enum(['amount', 'time', 'none']),
  unit: z.enum(['min', 'hours', 'pages', 'g', 'glasses', 'steps', 'times']).nullable(),
  targets: z.array(
    z.object({
      from_week: z.number().int().min(1),
      amount: z.number().int().nullable(),
      time: clock.nullable(),
    }),
  ),
  points: z.number().int().min(1).max(10),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1),
  reminder_time: clock.nullable(),
});
const day = z.object({
  local_date: date,
  is_today: z.boolean(),
  is_logged: z.boolean(),
  score: z.number().int().min(0).max(10),
  done_count: z.number().int(),
  habit_count: z.number().int(),
  entries: z.array(
    z.object({
      habit_id: id,
      points: z.number().int(),
      is_rest_day: z.boolean(),
      is_done: z.boolean().nullable(),
    }),
  ),
  food_note: z.string().nullable(),
  mood: mood.nullable(),
  checked_in_at: z.string().nullable(),
});
const week = z.object({
  number: z.number().int().min(1),
  start_date: date,
  end_date: date,
  result,
  average_score: z.number().nullable(),
  logged_days: z.number().int(),
  required_days: z.number().int(),
  days: z
    .array(
      z.object({
        local_date: date,
        state: z.enum(['logged', 'missed', 'today', 'upcoming', 'paused', 'ended']),
        score: z.number().int().nullable(),
      }),
    )
    .length(7),
  habits: z.array(
    z.object({
      habit_id: id,
      name: z.string(),
      kind,
      done: z.number().int(),
      rest_days: z.number().int(),
      out_of: z.number().int(),
    }),
  ),
  insight: z.object({
    code: z.enum(['not_enough_data', 'on_track', 'habit_behind']),
    habit_id: id.nullable(),
    done: z.number().int().nullable(),
    out_of: z.number().int().nullable(),
  }),
});
const program = z.object({
  id,
  name: z.string().min(1).max(60),
  template_code: z.enum(['fitness_reset', 'better_sleep', 'reading_habit', 'blank']),
  status,
  start_date: date,
  end_date: date,
  ended_on: date.nullable(),
  length_weeks: z.number().int().min(1),
  day_number: z.number().int(),
  day_count: z.number().int(),
  check_in_time: clock.nullable(),
  habits: z.array(habit).min(1),
  loggable_days: z.array(day).max(2),
  current_week: week,
  weeks: z.array(z.object({ number: z.number().int(), result })).min(1),
  version: z.number().int().min(1),
  local_date: date,
});
const overview = z.object({
  contract_version: z.literal('1.0'),
  local_date: date,
  current: program.nullable(),
  past: z.array(
    z.object({
      id,
      name: z.string(),
      status,
      start_date: date,
      end_date: date,
      ended_on: date.nullable(),
      length_weeks: z.number().int(),
      weeks_completed: z.number().int(),
      average_score: z.number().nullable(),
    }),
  ),
});

function check<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  // The reason stays out of the error: it could quote personal content.
  if (!parsed.success)
    throw new ApiError('invalidResponse', 'The Programs response could not be verified.');
  return parsed.data;
}

export const requireOverview = (value: unknown): ProgramsOverview => check(overview, value);
export const requireProgram = (value: unknown): Program => check(program, value);
export const requireWeek = (value: unknown): ProgramWeek => check(week, value);
