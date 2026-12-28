import { createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import { createOnboardingService } from '@/features/onboarding/service';
import type { SavePlanBody, SaveWorkoutBody, WeightUnit } from '../types';
import { requireOverview, requireWorkout } from './validation';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
const ROOT = '/api/v1/workout';

/** Every change answers with the whole overview, so the screen always shows what was stored. */
export function createWorkoutService(request: Request) {
  const onboarding = createOnboardingService(request);
  return {
    /** The units chosen at sign-up. Only a starting point: every plan has its own switch. */
    signUpUnit: async (credential: string, signal?: AbortSignal): Promise<WeightUnit | null> => {
      const { unit_preference: unit } = await onboarding.get(credential, signal);
      if (!unit.confirmed || !unit.value) return null;
      return unit.value === 'imperial' ? 'lb' : 'kg';
    },
    overview: async (credential: string, timezone: string, signal?: AbortSignal) =>
      requireOverview(
        await request<unknown>({
          path: ROOT,
          method: 'GET',
          query: { timezone },
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    savePlan: async (credential: string, body: SavePlanBody) =>
      requireOverview(
        await request<unknown, SavePlanBody>({
          path: `${ROOT}/plan`,
          method: 'PUT',
          credential,
          body,
          expectedStatuses: [200],
        }),
      ),
    /** The phone chose the ID, so the same workout can be sent again without being stored twice. */
    saveWorkout: async (credential: string, id: string, body: SaveWorkoutBody) =>
      requireWorkout(
        await request<unknown, SaveWorkoutBody>({
          path: `${ROOT}/workouts/${id}`,
          method: 'PUT',
          credential,
          body,
          expectedStatuses: [200],
        }),
      ),
    workout: async (credential: string, id: string) =>
      requireWorkout(
        await request<unknown>({
          path: `${ROOT}/workouts/${id}`,
          method: 'GET',
          credential,
          expectedStatuses: [200],
        }),
      ),
    deletePlan: async (credential: string, timezone: string, expected_version: number) =>
      requireOverview(
        await request<unknown>({
          path: `${ROOT}/plan`,
          method: 'DELETE',
          query: { timezone, expected_version },
          credential,
          expectedStatuses: [200],
        }),
      ),
  };
}
export type WorkoutService = ReturnType<typeof createWorkoutService>;

export const workoutService = createWorkoutService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
