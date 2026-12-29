import { z } from 'zod';
import { ApiError, createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import type { DayChanges, ReviewWeek, WeekChanges } from '../types';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
const ROOT = '/api/v1/review';

const date = z.iso.date();
const instant = z.iso.datetime({ offset: true });
const whole = z.number().int().nonnegative();
const words = z.string().min(1);
const item = z.object({
  id: z.uuid(),
  title: words,
  scheduled_for_date: date,
  timezone: words,
  scheduled_start_at: instant.nullable(),
  scheduled_end_at: instant.nullable(),
  is_priority: z.boolean(),
  completed_at: instant.nullable(),
  created_at: instant,
  updated_at: instant,
  version: z.number().int().positive(),
});
const answers = z.object({
  proud: z.object({ key: words, title: words }).nullable(),
  reason: z
    .object({
      plan_item_id: z.uuid().nullable(),
      code: z.enum(['no_time', 'how_to_start', 'no_energy', 'came_up', 'not_important']).nullable(),
      text: z.string().nullable(),
    })
    .nullable(),
  note: z.string().nullable(),
  observation: z.string().nullable(),
  change: z
    .object({
      kind: z.enum(['plan', 'let_go', 'none']),
      title: z.string().nullable(),
      plan_item_id: z.uuid().nullable(),
    })
    .nullable(),
  reviewed_at: instant.nullable(),
});
const week: z.ZodType<ReviewWeek> = z.object({
  contract_version: z.literal('1.0'),
  local_date: date,
  week_start: date,
  week_end: date,
  has_earlier: z.boolean(),
  task_count: whole,
  tasks: z.array(z.object({ item, path: z.array(date) })).max(500),
  water: z
    .object({
      glass_count: z.number().int().positive(),
      days: z
        .array(z.object({ local_date: date, filled_count: z.number().int().positive() }))
        .max(7),
    })
    .nullable(),
  focus: z
    .object({
      days: z
        .array(z.object({ local_date: date, focused_seconds: whole, round_count: whole }))
        .max(7),
      top: z.object({ title: words, focused_seconds: whole }).nullable(),
    })
    .nullable(),
  coming_days: z
    .array(
      z.object({
        local_date: date,
        busy: z.array(z.object({ start_at: instant, end_at: instant.nullable() })),
      }),
    )
    .length(7),
  days: z
    .array(
      z.object({
        local_date: date,
        good_title: z.string().nullable(),
        note: z.string().nullable(),
      }),
    )
    .max(7),
  review: answers.nullable(),
  before: z.object({ review: answers.nullable(), change_item: item.nullable() }),
  left_out: z.array(z.string()),
});

/** Anything unexpected is an error, never a wrong picture. */
export function requireReviewWeek(value: unknown, start?: string): ReviewWeek {
  const result = week.safeParse(value);
  if (!result.success || (start && result.data.week_start !== start))
    throw new ApiError('invalidResponse', 'The Review response was invalid.');
  return result.data;
}

/** Every answer is the whole week, so the app always shows what is really stored. */
export function createReviewService(request: Request) {
  return {
    week: async (credential: string, start: string, timezone: string, signal?: AbortSignal) =>
      requireReviewWeek(
        await request<unknown>({
          path: `${ROOT}/weeks/${start}`,
          method: 'GET',
          query: { timezone },
          credential,
          signal,
          expectedStatuses: [200],
        }),
        start,
      ),
    changeWeek: async (credential: string, start: string, timezone: string, changes: WeekChanges) =>
      requireReviewWeek(
        await request<unknown, WeekChanges & { timezone: string }>({
          path: `${ROOT}/weeks/${start}`,
          method: 'PATCH',
          credential,
          body: { timezone, ...changes },
          expectedStatuses: [200],
        }),
        start,
      ),
    changeDay: async (credential: string, day: string, timezone: string, changes: DayChanges) =>
      requireReviewWeek(
        await request<unknown, DayChanges & { timezone: string }>({
          path: `${ROOT}/days/${day}`,
          method: 'PATCH',
          credential,
          body: { timezone, ...changes },
          expectedStatuses: [200],
        }),
      ),
    /** "That's not right", or bring it back. */
    leaveOut: async (
      credential: string,
      code: string,
      isLeftOut: boolean,
      start: string,
      timezone: string,
    ) =>
      requireReviewWeek(
        await request<unknown, { timezone: string; week_start: string; is_left_out: boolean }>({
          path: `${ROOT}/observations/${code}`,
          method: 'PUT',
          credential,
          body: { timezone, week_start: start, is_left_out: isLeftOut },
          expectedStatuses: [200],
        }),
        start,
      ),
  };
}
export type ReviewService = ReturnType<typeof createReviewService>;
export const reviewService = createReviewService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
