import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@/api';
import {
  FEATURE_FLAG_MAX_AGE_MS,
  featureFlagCacheStorage,
  isOfflineFailure,
  resolveServerFlag,
  usableRecord,
  type FeatureFlagRecord,
} from './featureFlagCache';

const NOW = 1_800_000_000_000;
const record = (overrides: Partial<FeatureFlagRecord> = {}): FeatureFlagRecord => ({
  accountId: 'a',
  enabled: true,
  fetchedAt: NOW - 60_000,
  ...overrides,
});
const offline = new ApiError('network', 'down');

describe('which errors may use the last known answer', () => {
  it('only network and timeout', () => {
    expect(isOfflineFailure(offline)).toBe(true);
    expect(isOfflineFailure(new ApiError('timeout', 'slow'))).toBe(true);
    for (const error of [
      new ApiError('http', 'no', { status: 401 }),
      new ApiError('http', 'no', { status: 403 }),
      new ApiError('http', 'no', { status: 500 }),
      new ApiError('http', 'no', { status: 503 }),
      new ApiError('invalidResponse', 'bad'),
      new ApiError('cancelled', 'x'),
      new ApiError('unexpected', 'x'),
      new Error('shape'),
      'string',
    ])
      expect(isOfflineFailure(error)).toBe(false);
  });
});

describe('usableRecord', () => {
  it('needs the same account and an age under 24 hours', () => {
    expect(usableRecord(record(), 'a', NOW)).not.toBeNull();
    expect(
      usableRecord(record({ fetchedAt: NOW - FEATURE_FLAG_MAX_AGE_MS + 1 }), 'a', NOW),
    ).not.toBeNull();
    expect(usableRecord(record({ fetchedAt: NOW - FEATURE_FLAG_MAX_AGE_MS }), 'a', NOW)).toBeNull();
    expect(usableRecord(record({ fetchedAt: NOW - 25 * 3600_000 }), 'a', NOW)).toBeNull();
    expect(usableRecord(record(), 'b', NOW)).toBeNull();
    expect(usableRecord(null, 'a', NOW)).toBeNull();
    expect(usableRecord(record({ fetchedAt: NOW + 5000 }), 'a', NOW)).toBeNull();
  });
});

describe('resolveServerFlag', () => {
  const base = { fresh: undefined, error: null, record: null, account: 'a', now: NOW };

  it('a fresh answer always wins, including off (kill switch while online)', () => {
    expect(resolveServerFlag({ ...base, fresh: true })).toBe(true);
    expect(resolveServerFlag({ ...base, fresh: false, record: record({ enabled: true }) })).toBe(
      false,
    );
  });

  it('is undecided while still checking', () => {
    expect(resolveServerFlag(base)).toBeUndefined();
  });

  it('offline with a usable record uses it, on or off', () => {
    expect(resolveServerFlag({ ...base, error: offline, record: record() })).toBe(true);
    expect(resolveServerFlag({ ...base, error: offline, record: record({ enabled: false }) })).toBe(
      false,
    );
  });

  it('offline with no record, a stale record or another account fails closed', () => {
    expect(resolveServerFlag({ ...base, error: offline })).toBe(false);
    expect(
      resolveServerFlag({
        ...base,
        error: offline,
        record: record({ fetchedAt: NOW - 25 * 3600_000 }),
      }),
    ).toBe(false);
    expect(resolveServerFlag({ ...base, error: offline, record: record({ accountId: 'b' }) })).toBe(
      false,
    );
  });

  it('any other error fails closed even with a usable record', () => {
    for (const status of [401, 403, 500, 503])
      expect(
        resolveServerFlag({
          ...base,
          error: new ApiError('http', 'x', { status }),
          record: record(),
        }),
      ).toBe(false);
    expect(
      resolveServerFlag({ ...base, error: new ApiError('invalidResponse', 'x'), record: record() }),
    ).toBe(false);
    expect(resolveServerFlag({ ...base, error: new Error('shape'), record: record() })).toBe(false);
  });
});

describe('persisted record', () => {
  beforeEach(async () => AsyncStorage.clear());

  it('round-trips and clears', async () => {
    await featureFlagCacheStorage.write(record());
    expect(await featureFlagCacheStorage.read()).toEqual(record());
    await featureFlagCacheStorage.clear();
    expect(await featureFlagCacheStorage.read()).toBeNull();
  });

  it('holds only an account id, a boolean and a time', async () => {
    await featureFlagCacheStorage.write(record());
    const raw = await AsyncStorage.getItem('@pos/voice-flag-cache');
    expect(Object.keys(JSON.parse(raw ?? '{}')).sort()).toEqual([
      'accountId',
      'enabled',
      'fetchedAt',
    ]);
  });

  it.each([
    'not json',
    '{}',
    JSON.stringify({ accountId: 'a', enabled: 'yes', fetchedAt: 1 }),
    JSON.stringify({ accountId: 'a', enabled: true, fetchedAt: 1, extra: 'x' }),
    JSON.stringify({ accountId: 'a', enabled: true, fetchedAt: -1 }),
  ])('ignores a malformed record %s', async (raw) => {
    await AsyncStorage.setItem('@pos/voice-flag-cache', raw);
    expect(await featureFlagCacheStorage.read()).toBeNull();
  });
});
