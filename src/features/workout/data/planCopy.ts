import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WorkoutOverview } from '../types';
import { requireOverview } from './validation';

/**
 * A copy of the last answer about the plan, so a gym without a signal still shows it after POS was
 * closed. Approved by the founder on 2026-12-28. It holds the plan and the numbers the coach needs.
 * No notes, and nothing about how the body felt. It is deleted on sign-out, and never logged.
 */
type Storage = Pick<
  typeof AsyncStorage,
  'getItem' | 'setItem' | 'removeItem' | 'getAllKeys' | 'multiRemove'
>;
export const COPY_PREFIX = '@pos/workout/plan/v1/';

export const withoutNotes = (overview: WorkoutOverview): WorkoutOverview => ({
  ...overview,
  recent_workouts: overview.recent_workouts.map((workout) => ({ ...workout, note: null })),
  rest_notes: [],
});

export function createPlanCopy(storage: Storage = AsyncStorage) {
  // One after another, so a late write can never come back after the copy was deleted.
  let queue: Promise<unknown> = Promise.resolve();
  const next = <T>(work: () => Promise<T>, otherwise: T): Promise<T> => {
    const done = queue.then(work).catch(() => otherwise);
    queue = done;
    return done;
  };
  return {
    load: (account: string): Promise<WorkoutOverview | null> =>
      next(async () => {
        const text = await storage.getItem(COPY_PREFIX + account);
        return text ? requireOverview(JSON.parse(text)) : null;
      }, null),
    save: (account: string, overview: WorkoutOverview): Promise<void> =>
      next(
        () => storage.setItem(COPY_PREFIX + account, JSON.stringify(withoutNotes(overview))),
        undefined,
      ),
    /** Every copy on this phone, or all but the one of the account that is signed in. */
    clear: (keep?: string): Promise<void> =>
      next(async () => {
        const keys = (await storage.getAllKeys()).filter(
          (key) => key.startsWith(COPY_PREFIX) && key !== COPY_PREFIX + (keep ?? ''),
        );
        if (keys.length > 0) await storage.multiRemove(keys);
      }, undefined),
  };
}
export const planCopy = createPlanCopy();
