import { createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import { createOnboardingService } from '@/features/onboarding/data/service';
import type { AboutYou } from '@/features/onboarding/types';
import type {
  DayChange,
  NextTargetValues,
  RestNote,
  SavePlanBody,
  SaveWorkoutBody,
  SetupValues,
  WeightUnit,
} from '../types';
import { requireOverview, requirePage, requireWorkout } from './validation';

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
    /** What was told in onboarding: goal, weight, age and what they want to use. */
    aboutYou: async (credential: string, signal?: AbortSignal): Promise<AboutYou> =>
      (await onboarding.get(credential, signal)).about_you,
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
    workout: async (credential: string, id: string, signal?: AbortSignal) =>
      requireWorkout(
        await request<unknown>({
          path: `${ROOT}/workouts/${id}`,
          method: 'GET',
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    deleteWorkout: async (credential: string, id: string): Promise<void> => {
      await request<unknown>({
        path: `${ROOT}/workouts/${id}`,
        method: 'DELETE',
        credential,
        expectedStatuses: [204],
      });
    },
    /** All workouts, newest first, page by page. */
    history: async (credential: string, cursor?: string, signal?: AbortSignal) =>
      requirePage(
        await request<unknown>({
          path: `${ROOT}/workouts`,
          method: 'GET',
          query: { limit: 50, ...(cursor && { cursor }) },
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    /** All changes together or none, for example "not today, but tomorrow". */
    changeDays: async (credential: string, timezone: string, changes: readonly DayChange[]) =>
      requireOverview(
        await request<unknown, { timezone: string; changes: readonly DayChange[] }>({
          path: `${ROOT}/days`,
          method: 'PATCH',
          credential,
          body: { timezone, changes },
          expectedStatuses: [200],
        }),
      ),
    saveRestNote: async (credential: string, timezone: string, rest: RestNote) =>
      requireOverview(
        await request<unknown, { timezone: string } & Pick<RestNote, 'feeling' | 'note'>>({
          path: `${ROOT}/days/${rest.local_date}/rest-note`,
          method: 'PUT',
          credential,
          body: { timezone, feeling: rest.feeling, note: rest.note },
          expectedStatuses: [200],
        }),
      ),
    /** What was prepared for one day. An empty one takes it away again. */
    saveDaySetup: async (credential: string, timezone: string, date: string, setup: SetupValues) =>
      requireOverview(
        await request<unknown, SetupValues & { timezone: string }>({
          path: `${ROOT}/days/${date}/setup`,
          method: 'PUT',
          credential,
          body: { timezone, ...setup },
          expectedStatuses: [200],
        }),
      ),
    /** The person's own numbers for next time. */
    saveNextTarget: async (
      credential: string,
      timezone: string,
      key: string,
      values: NextTargetValues,
    ) =>
      requireOverview(
        await request<unknown, NextTargetValues & { timezone: string }>({
          path: `${ROOT}/next-targets/${key}`,
          method: 'PUT',
          credential,
          body: { timezone, ...values },
          expectedStatuses: [200],
        }),
      ),
    /** Back to what the coach says. */
    deleteNextTarget: async (credential: string, timezone: string, key: string) =>
      requireOverview(
        await request<unknown>({
          path: `${ROOT}/next-targets/${key}`,
          method: 'DELETE',
          query: { timezone },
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
