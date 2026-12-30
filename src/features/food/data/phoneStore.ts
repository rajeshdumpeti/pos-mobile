import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import type { FoodEntry } from '../types';
import { entrySchema } from './validation';

/**
 * Food on the phone that the server does not have yet. Approved by the founder on 2026-12-30 as an
 * exception to "never store personal content", like workouts: what was typed must never get lost.
 * Each one is deleted as soon as it is saved on the server. Nothing from here is ever logged.
 */
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;
const keyOf = (account: string) => `@pos/food/v1/${account}`;

export type WaitingEntry = {
  entry: FoodEntry;
  isNew: boolean;
  /** Why the server said no. Then it waits for the person. */
  refused?: string;
};
export type Waiting = {
  entries: WaitingEntry[];
  /** Deleted here, and not yet on the server. */
  deleted: string[];
};
export const nothingWaits: Waiting = { entries: [], deleted: [] };

const waitingEntry: z.ZodType<WaitingEntry> = z.object({
  entry: entrySchema,
  isNew: z.boolean(),
  refused: z.string().max(200).optional(),
});

/** Reads each food on its own: one broken one never takes the others with it. */
function read(value: unknown): Waiting {
  const box = (value ?? {}) as { v?: unknown; entries?: unknown; deleted?: unknown };
  if (box.v !== 1) return nothingWaits;
  const list = (part: unknown) => (Array.isArray(part) ? part : []);
  return {
    entries: list(box.entries).flatMap((item) => waitingEntry.safeParse(item).data ?? []),
    deleted: list(box.deleted).flatMap((item) => z.uuid().safeParse(item).data ?? []),
  };
}

export function createFoodPhoneStore(storage: Storage = AsyncStorage) {
  // One write after another: a slow older write can never replace a newer one.
  let queue: Promise<unknown> = Promise.resolve();
  return {
    async load(account: string): Promise<Waiting> {
      try {
        return read(JSON.parse((await storage.getItem(keyOf(account))) ?? 'null'));
      } catch {
        return nothingWaits;
      }
    },
    /** Answers whether the phone really has it. */
    save(account: string, value: Waiting): Promise<boolean> {
      const done = queue.then(async () => {
        try {
          if (value.entries.length + value.deleted.length === 0)
            await storage.removeItem(keyOf(account));
          else await storage.setItem(keyOf(account), JSON.stringify({ v: 1, ...value }));
          return true;
        } catch {
          return false;
        }
      });
      queue = done;
      return done;
    },
  };
}
export const foodPhoneStore = createFoodPhoneStore();
