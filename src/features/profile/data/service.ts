import { z } from 'zod';
import { ApiError, createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import type { DeletionProof, DeletionSummary, Profile, ProfileChange } from '../types';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
const ROOT = '/api/v1/account';

const profile: z.ZodType<Profile> = z.object({
  display_name: z.string().min(1),
  email: z.string().min(1),
  weight_unit: z.enum(['kg', 'lb']).nullable(),
  has_password: z.boolean().optional(),
  google_connected: z.boolean().optional(),
});
const whole = z.number().int().nonnegative();
const summary: z.ZodType<DeletionSummary> = z.object({
  tasks: whole,
  workouts: whole,
  water_days: whole,
  focus_minutes: whole,
  reviews: whole,
  programs: whole,
  food_days: whole.optional(),
});
function must<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ApiError('invalidResponse', 'The Profile response was invalid.');
  return result.data;
}

export function createProfileService(request: Request) {
  return {
    profile: async (credential: string, signal?: AbortSignal) =>
      must(
        profile,
        await request<unknown>({
          path: `${ROOT}/profile`,
          method: 'GET',
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    change: async (credential: string, changes: ProfileChange) =>
      must(
        profile,
        await request<unknown, ProfileChange>({
          path: `${ROOT}/profile`,
          method: 'PATCH',
          credential,
          body: changes,
          expectedStatuses: [200],
        }),
      ),
    deletionSummary: async (credential: string, signal?: AbortSignal) =>
      must(
        summary,
        await request<unknown>({
          path: `${ROOT}/deletion-summary`,
          method: 'GET',
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    /** This phone stays signed in, the others are signed out. */
    changePassword: async (credential: string, current: string, next: string) => {
      await request<void, { current_password: string; new_password: string }>({
        path: `${ROOT}/password`,
        method: 'POST',
        credential,
        body: { current_password: current, new_password: next },
        expectedStatuses: [204],
      });
    },
    deleteAccount: async (credential: string, proof: DeletionProof) => {
      await request<void, DeletionProof>({
        path: `${ROOT}/deletion`,
        method: 'POST',
        credential,
        body: proof,
        expectedStatuses: [204],
      });
    },
  };
}
export type ProfileService = ReturnType<typeof createProfileService>;
export const profileService = createProfileService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
