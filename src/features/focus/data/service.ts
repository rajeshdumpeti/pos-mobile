import { z } from 'zod';
import { ApiError, createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import type { FocusView, SaveRoundBody } from '../types';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
const ROOT = '/api/v1/focus';

const date = z.iso.date();
const instant = z.iso.datetime({ offset: true });
const whole = z.number().int().nonnegative();
const view: z.ZodType<FocusView> = z.object({
  contract_version: z.literal('1.0'),
  local_date: date,
  days: z
    .array(z.object({ local_date: date, focused_seconds: whole, round_count: whole }))
    .length(7),
  rounds: z
    .array(
      z.object({
        id: z.uuid(),
        title: z.string().min(1).max(200).nullable(),
        plan_item_id: z.uuid().nullable(),
        local_date: date,
        started_at: instant,
        ended_at: instant,
        focused_seconds: whole,
        planned_minutes: whole,
      }),
    )
    .max(50),
  recent_titles: z.array(z.string().min(1).max(200)).max(5),
});
export function requireFocus(value: unknown): FocusView {
  const result = view.safeParse(value);
  if (!result.success) throw new ApiError('invalidResponse', 'The Focus response was invalid.');
  return result.data;
}

/** Every answer is the whole view, so the app always shows what was really stored. */
export function createFocusService(request: Request) {
  return {
    get: async (credential: string, timezone: string, signal?: AbortSignal) =>
      requireFocus(
        await request<unknown>({
          path: ROOT,
          method: 'GET',
          query: { timezone },
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    save: async (credential: string, id: string, body: SaveRoundBody) =>
      requireFocus(
        await request<unknown, SaveRoundBody>({
          path: `${ROOT}/rounds/${id}`,
          method: 'PUT',
          credential,
          body,
          expectedStatuses: [200],
        }),
      ),
  };
}
export type FocusService = ReturnType<typeof createFocusService>;
export const focusService = createFocusService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
