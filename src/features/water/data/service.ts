import { z } from 'zod';
import { ApiError, createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import type { components } from '@/api/generated/schema';
import { appConfig } from '@/config/env';
import { GLASS_COUNT, type Glasses, type Water } from '../types';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
const ROOT = '/api/v1/water';
/** The extra field is sent only when it is needed, so an older server never sees it. */
type SetDayBody = Omit<components['schemas']['SetWaterDayRequest'], 'is_correction'> & {
  is_correction?: true;
};

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().min(0).max(GLASS_COUNT);
const water = z
  .object({
    contract_version: z.literal('1.0'),
    local_date: date,
    glass_count: z.literal(GLASS_COUNT),
    filled_glasses: z.array(count.min(1)).max(GLASS_COUNT),
    days: z.array(z.object({ local_date: date, filled_count: count })).length(7),
    has_history: z.boolean(),
  })
  .refine(
    (value) =>
      new Set(value.filled_glasses).size === value.filled_glasses.length &&
      value.days[6]?.local_date === value.local_date &&
      value.days[6]?.filled_count === value.filled_glasses.length,
  );

/** Anything unexpected is an error, never a wrong count on the screen. */
export function requireWater(value: unknown): Water {
  const result = water.safeParse(value);
  if (!result.success) throw new ApiError('unexpected', 'Unexpected Water response.');
  return result.data;
}

export function createWaterService(request: Request) {
  return {
    get: async (credential: string, timezone: string, signal?: AbortSignal) =>
      requireWater(
        await request<unknown>({
          path: ROOT,
          method: 'GET',
          query: { timezone },
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    /** Replaces the whole day, so sending the same glasses twice is safe. */
    setDay: async (
      credential: string,
      localDate: string,
      glasses: Glasses,
      timezone: string,
      /** The person corrects a past day on purpose. A normal tap only changes today. */
      correction = false,
    ) =>
      requireWater(
        await request<unknown, SetDayBody>({
          path: `${ROOT}/days/${localDate}`,
          method: 'PUT',
          credential,
          body: {
            timezone,
            filled_glasses: [...glasses].sort((a, b) => a - b),
            ...(correction ? { is_correction: true } : {}),
          },
          expectedStatuses: [200],
        }),
      ),
  };
}

export const waterService = createWaterService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
