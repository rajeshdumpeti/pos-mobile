import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import type { Training, Unsent } from '../logic/training';

/**
 * Workouts on the phone: the one that is happening, and finished ones the server does not have yet.
 * Approved by the founder on 2026-12-28 as an exception to "never store personal content": a gym
 * often has no signal, and a set must never get lost. Each one is deleted as soon as it is saved on
 * the server. Nothing else about training is kept here, and nothing from here is ever logged.
 */
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;
const keyOf = (account: string) => `@pos/workout/v1/${account}`;

const whole = z.number().int().min(0);
const key = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);
const name = z.string().min(1).max(60);
const measure = z.enum(['load_reps', 'reps', 'seconds', 'minutes', 'steps']);
const area = z.enum(['chest', 'back', 'shoulders', 'legs', 'arms', 'core', 'cardio', 'other']);
const set = z.object({
  amount: whole,
  loadGrams: whole.nullable(),
  distanceMeters: whole.nullable(),
});
const training: z.ZodType<Training> = z
  .object({
    id: z.uuid(),
    name,
    sessionId: z.uuid().nullable(),
    takesTurn: z.boolean(),
    unit: z.enum(['kg', 'lb']),
    startedAt: whole,
    localDate: z.iso.date(),
    at: whole,
    exercises: z
      .array(
        z.object({
          key,
          name,
          measure,
          area,
          plannedSets: whole,
          target: whole,
          targetLoad: whole.nullable(),
          goal: whole,
          why: z.string().max(200),
          last: z.array(set),
          skipped: z.boolean(),
          replaces: z.object({ key, name }).nullable(),
          sets: z.array(set.extend({ done: z.boolean(), own: z.boolean() })).min(1),
        }),
      )
      .max(30),
    restUntil: whole.nullable(),
    restSeconds: whole.max(600),
    lastSetAt: whole.nullable(),
  })
  .refine((value) => value.at === 0 || value.at < value.exercises.length);
const unsent: z.ZodType<Unsent> = z.object({
  id: z.uuid(),
  version: whole.optional(),
  refused: z.string().max(300).optional(),
  body: z.object({
    name,
    local_date: z.iso.date(),
    started_at: z.iso.datetime(),
    finished_at: z.iso.datetime(),
    note: z.string().max(300).nullable().optional(),
    plan_session_id: z.uuid().nullable().optional(),
    takes_plan_turn: z.boolean(),
    entries: z
      .array(
        z.object({
          exercise_key: key,
          exercise_name: name,
          measure,
          area,
          planned_set_count: whole,
          target_amount: whole,
          target_load_grams: whole.nullable().optional(),
          goal_amount: whole,
          is_skipped: z.boolean(),
          replaces_exercise_key: key.nullable().optional(),
          replaces_exercise_name: name.nullable().optional(),
          sets: z.array(
            z.object({
              amount: whole.nullable(),
              load_grams: whole.nullable().optional(),
              distance_meters: whole.nullable().optional(),
            }),
          ),
        }),
      )
      .min(1),
  }),
});

export type OnPhone = {
  training: Training | null;
  unsent: Unsent[];
  /** The person's own rest between sets, in seconds. Nothing means the usual one. */
  restSeconds: number | null;
};
export const nothingOnPhone: OnPhone = { training: null, unsent: [], restSeconds: null };

/** Reads each part on its own: one broken part never takes a finished workout with it. */
function read(value: unknown): OnPhone {
  const box = (value ?? {}) as { v?: unknown; training?: unknown; unsent?: unknown };
  if (box.v !== 1) return nothingOnPhone;
  const rest = whole
    .max(600)
    .nullable()
    .safeParse((box as { restSeconds?: unknown }).restSeconds);
  return {
    training: training.nullable().safeParse(box.training).data ?? null,
    unsent: (Array.isArray(box.unsent) ? box.unsent : []).flatMap(
      (item) => unsent.safeParse(item).data ?? [],
    ),
    restSeconds: rest.data ?? null,
  };
}

export function createPhoneStore(storage: Storage = AsyncStorage) {
  // One write after another: a slow older write can never replace a newer one.
  let queue: Promise<unknown> = Promise.resolve();
  return {
    async load(account: string): Promise<OnPhone> {
      try {
        return read(JSON.parse((await storage.getItem(keyOf(account))) ?? 'null'));
      } catch {
        return nothingOnPhone;
      }
    },
    /** Answers whether the phone really has it. */
    save(account: string, value: OnPhone): Promise<boolean> {
      const write = async () => {
        try {
          if (!value.training && value.unsent.length === 0 && value.restSeconds === null)
            await storage.removeItem(keyOf(account));
          else await storage.setItem(keyOf(account), JSON.stringify({ v: 1, ...value }));
          return true;
        } catch {
          return false;
        }
      };
      const done = queue.then(write);
      queue = done;
      return done;
    },
  };
}
export const phoneStore = createPhoneStore();
