import { createAuthorizedHttpClient } from '@/api';
import type { HttpRequest } from '@/api/client';
import { appConfig } from '@/config/env';
import { createOnboardingService } from '@/features/onboarding/data/service';
import type { AboutYou } from '@/features/onboarding/types';
import type { FoodEntryChange, FoodSettings, OwnFood, SavedMeal } from '../types';
import {
  requireEntries,
  requireOverview,
  requireOwnFood,
  requireProducts,
  requireSavedMeal,
  requireSettings,
} from './validation';

type Request = <R, B = never>(input: HttpRequest<B>) => Promise<R>;
const ROOT = '/api/v1/food';

export function createFoodService(request: Request) {
  const onboarding = createOnboardingService(request);
  const put = <B>(path: string, credential: string, body: B) =>
    request<unknown, B>({
      path: `${ROOT}${path}`,
      method: 'PUT',
      credential,
      body,
      expectedStatuses: [200],
    });
  const remove = async (path: string, credential: string): Promise<void> => {
    await request<unknown>({
      path: `${ROOT}${path}`,
      method: 'DELETE',
      credential,
      expectedStatuses: [204],
    });
  };
  return {
    /** Weight, height and goal from "About you", for a first idea of a protein goal. */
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
    /** Up to 31 days, also long ago. */
    entries: async (credential: string, start: string, end: string, signal?: AbortSignal) =>
      requireEntries(
        await request<unknown>({
          path: `${ROOT}/entries`,
          method: 'GET',
          query: { start_date: start, end_date: end },
          credential,
          signal,
          expectedStatuses: [200],
        }),
      ),
    /** The phone chose the IDs, so the same food can be sent again without being stored twice. */
    saveEntries: async (credential: string, timezone: string, entries: FoodEntryChange[]) =>
      requireEntries(await put('/entries', credential, { timezone, entries })),
    deleteEntry: (credential: string, id: string) => remove(`/entries/${id}`, credential),
    /** A POST, so the words are never part of an address that somebody writes down. */
    searchProducts: async (credential: string, text: string, signal?: AbortSignal) =>
      requireProducts(
        await request<unknown, { text: string }>({
          path: `${ROOT}/products/search`,
          method: 'POST',
          credential,
          body: { text },
          signal,
          expectedStatuses: [200],
        }),
      ),
    saveSettings: async (credential: string, settings: FoodSettings) =>
      requireSettings(await put('/settings', credential, settings)),
    saveOwnFood: async (credential: string, { id, ...body }: OwnFood) =>
      requireOwnFood(await put(`/own-foods/${id}`, credential, body)),
    deleteOwnFood: (credential: string, id: string) => remove(`/own-foods/${id}`, credential),
    saveMeal: async (credential: string, { id, ...body }: SavedMeal) =>
      requireSavedMeal(await put(`/meals/${id}`, credential, body)),
    deleteMeal: (credential: string, id: string) => remove(`/meals/${id}`, credential),
  };
}
export type FoodService = ReturnType<typeof createFoodService>;

export const foodService = createFoodService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);
