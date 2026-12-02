import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isVoiceBuildEnabled } from '@/config/env';
import { usePlanning, planningKeys } from '@/features/today/PlanningProvider';
import { planningQueryPolicy } from '@/features/today/useToday';
import {
  featureFlagCacheStorage,
  resolveServerFlag,
  type FeatureFlagCacheStorage,
  type FeatureFlagRecord,
} from './featureFlagCache';
import {
  defaultFeatureFlagService,
  featureFlagKeys,
  type FeatureFlagService,
} from './featureFlags';
import * as nativeVoice from './native';
import type { VoiceAvailabilityStatus } from './native';

/** The slice of the native module this feature uses; tests pass a fake. */
export type VoiceNative = Pick<
  typeof nativeVoice,
  | 'getAvailability'
  | 'requestPermissions'
  | 'start'
  | 'stop'
  | 'cancel'
  | 'onStateChange'
  | 'onPartial'
  | 'onFinal'
  | 'onEnd'
>;
export const defaultVoiceNative: VoiceNative = nativeVoice;

export type VoiceUnavailableReason =
  | 'build_flag_off'
  | 'unsupported_platform'
  | 'server_flag_off'
  | 'checking'
  | `native_${VoiceAvailabilityStatus}`;

export type VoiceAvailabilityDecision = { enabled: boolean; reason?: VoiceUnavailableReason };

/**
 * Pure gate: ALL four keys must be on. `permission_undetermined` counts as available, and so
 * does `permission_denied`: the mic stays visible and tapping it explains how to turn access
 * back on (AC-02). Restricted, unsupported and model states still hide it.
 */
export function decideVoiceAvailability(input: {
  buildFlag: boolean;
  serverFlag: boolean | undefined;
  platform: string;
  nativeStatus: VoiceAvailabilityStatus | undefined;
}): VoiceAvailabilityDecision {
  if (!input.buildFlag) return { enabled: false, reason: 'build_flag_off' };
  if (input.platform !== 'ios') return { enabled: false, reason: 'unsupported_platform' };
  if (input.serverFlag === undefined) return { enabled: false, reason: 'checking' };
  if (!input.serverFlag) return { enabled: false, reason: 'server_flag_off' };
  if (input.nativeStatus === undefined) return { enabled: false, reason: 'checking' };
  if (
    input.nativeStatus !== 'available' &&
    input.nativeStatus !== 'permission_undetermined' &&
    input.nativeStatus !== 'permission_denied'
  )
    return { enabled: false, reason: `native_${input.nativeStatus}` };
  return { enabled: true };
}

const disabled: VoiceAvailabilityDecision = { enabled: false, reason: 'checking' };
type AvailabilityContext = { decision: VoiceAvailabilityDecision; refresh: () => void };
const Context = createContext<AvailabilityContext>({
  decision: disabled,
  refresh: () => undefined,
});

/** Re-reads the native status, for example after a permission prompt was answered. */
export function useVoiceAvailabilityRefresh(): () => void {
  return useContext(Context).refresh;
}

/**
 * Whether the mic may be shown. The reason code is exposed in development builds only.
 * Outside a provider (or on any error) voice is off.
 */
export function useVoiceAvailability(): VoiceAvailabilityDecision {
  const { decision: value } = useContext(Context);
  return __DEV__ || value.enabled ? value : { enabled: value.enabled };
}

export function VoiceAvailabilityProvider({
  children,
  featureService = defaultFeatureFlagService,
  native = defaultVoiceNative,
  flagCache = featureFlagCacheStorage,
}: {
  children: ReactNode;
  featureService?: FeatureFlagService;
  native?: VoiceNative;
  flagCache?: FeatureFlagCacheStorage;
}) {
  const planning = usePlanning();
  const client = useQueryClient();
  const buildFlag = isVoiceBuildEnabled();
  const ios = Platform.OS === 'ios';
  const eligible = buildFlag && ios;

  const query = useQuery({
    ...planningQueryPolicy,
    queryKey: featureFlagKeys.account(planning.account),
    enabled: eligible,
    queryFn: ({ signal }) => featureService.get(planning.credential(), signal),
  });
  const refetch = useRef(query.refetch);
  refetch.current = query.refetch;

  // The last server answer, kept in memory and in a small content-free record (VOICE-QA-07).
  const [lastKnown, setLastKnown] = useState<FeatureFlagRecord | null>(null);
  useEffect(() => {
    if (!eligible) return;
    let active = true;
    flagCache
      .read()
      .then((record) => {
        if (active) setLastKnown((current) => current ?? record);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [eligible, flagCache]);
  useEffect(() => {
    if (!query.isSuccess || !query.data) return;
    const record: FeatureFlagRecord = {
      accountId: planning.account,
      enabled: query.data.voiceEntryEnabled,
      fetchedAt: query.dataUpdatedAt,
    };
    setLastKnown(record);
    void flagCache.write(record).catch(() => undefined);
  }, [flagCache, planning.account, query.data, query.dataUpdatedAt, query.isSuccess]);
  // Sign-out, session expiry and account change unmount this provider: forget the record.
  useEffect(
    () => () => {
      void flagCache.clear().catch(() => undefined);
    },
    [flagCache],
  );

  // Refetch when the app returns to the foreground and whenever Today is refetched.
  useEffect(() => {
    if (!eligible) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch.current({ cancelRefetch: false });
    });
    const todayPrefix = [...planningKeys.account(planning.account), 'today'];
    const unsubscribe = client.getQueryCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.action.type === 'success' &&
        todayPrefix.every((part, index) => event.query.queryKey[index] === part)
      )
        void refetch.current({ cancelRefetch: false });
    });
    return () => {
      subscription.remove();
      unsubscribe();
    };
  }, [client, eligible, planning.account]);

  const [nativeStatus, setNativeStatus] = useState<VoiceAvailabilityStatus>();
  const refreshNative = useCallback(async () => {
    try {
      const result = await native.getAvailability();
      setNativeStatus(result.status);
    } catch {
      setNativeStatus('unsupported_platform');
    }
  }, [native]);
  useEffect(() => {
    if (!eligible) return;
    void refreshNative();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshNative();
    });
    return () => subscription.remove();
  }, [eligible, refreshNative]);

  // Fail closed, except that a network or timeout failure may use the last known answer
  // (same account, under 24 hours). Any other error, or no record, means voice is off.
  const serverFlag = !eligible
    ? undefined
    : resolveServerFlag({
        fresh: query.isError ? undefined : query.data?.voiceEntryEnabled,
        error: query.isError ? query.error : null,
        record: lastKnown,
        account: planning.account,
        now: Date.now(),
      });

  const decision = useMemo(
    () =>
      decideVoiceAvailability({
        buildFlag,
        serverFlag,
        platform: Platform.OS,
        nativeStatus,
      }),
    [buildFlag, serverFlag, nativeStatus],
  );
  const value = useMemo(
    () => ({ decision, refresh: () => void refreshNative() }),
    [decision, refreshNative],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
