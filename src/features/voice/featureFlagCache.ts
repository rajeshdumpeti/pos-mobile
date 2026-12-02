import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { ApiError } from '@/api';

/**
 * The last answer the server gave for GET /api/v1/features, so the mic can stay while the phone
 * is offline. It holds only an account id, a boolean and a time: no content of any kind.
 */
export type FeatureFlagRecord = { accountId: string; enabled: boolean; fetchedAt: number };

export const FEATURE_FLAG_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const recordSchema = z.strictObject({
  accountId: z.string().min(1).max(64),
  enabled: z.boolean(),
  fetchedAt: z.number().int().nonnegative(),
});

export type FeatureFlagCacheStorage = {
  read: () => Promise<FeatureFlagRecord | null>;
  write: (record: FeatureFlagRecord) => Promise<void>;
  clear: () => Promise<void>;
};

const flagCacheKey = '@pos/voice-flag-cache';

export const featureFlagCacheStorage: FeatureFlagCacheStorage = {
  read: async () => {
    const raw = await AsyncStorage.getItem(flagCacheKey);
    if (raw === null) return null;
    try {
      const parsed = recordSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  },
  write: (record) => AsyncStorage.setItem(flagCacheKey, JSON.stringify(record)),
  clear: () => AsyncStorage.removeItem(flagCacheKey),
};

/** Only a network or timeout failure may fall back to the last known answer. */
export function isOfflineFailure(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.category === 'network' || error.category === 'timeout')
  );
}

/** The last known answer, if it is for this account and younger than 24 hours. */
export function usableRecord(
  record: FeatureFlagRecord | null,
  account: string,
  now: number,
): FeatureFlagRecord | null {
  if (!record || record.accountId !== account) return null;
  const age = now - record.fetchedAt;
  return age >= 0 && age < FEATURE_FLAG_MAX_AGE_MS ? record : null;
}

/**
 * The server answer the mic should follow.
 * - A fresh answer always wins (so "off" takes effect the moment the phone is online).
 * - On a network or timeout error only, a usable last answer is used.
 * - Any other error, no usable record, or a record for another account fails closed.
 * - undefined means still checking.
 */
export function resolveServerFlag(input: {
  fresh: boolean | undefined;
  error: unknown;
  record: FeatureFlagRecord | null;
  account: string;
  now: number;
}): boolean | undefined {
  if (input.error !== null && input.error !== undefined) {
    if (!isOfflineFailure(input.error)) return false;
    return usableRecord(input.record, input.account, input.now)?.enabled ?? false;
  }
  return input.fresh;
}
