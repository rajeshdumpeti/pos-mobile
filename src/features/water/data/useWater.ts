import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isWaterBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { planningRoot, usePlanning } from '@/features/today/PlanningProvider';
import { boundaryMarker, resolveTimeZone } from '@/features/today/time';
import { GLASS_COUNT, type Glasses, type Water } from '../types';
import { waterService } from './service';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const waterKeys = {
  all: (account: string) => [...planningRoot, account, 'water'] as const,
  day: (account: string, zone: string) => [...waterKeys.all(account), zone] as const,
};
const codeOf = (error: unknown) => (error instanceof ApiError ? error.metadata.code : undefined);

/** Today's glasses and the last 7 days, as the server last confirmed them. */
export function useWater() {
  const planning = usePlanning();
  const offline = useAuthenticationConnectivity() === 'offline';
  const zone = resolveTimeZone();
  const query = useQuery({
    queryKey: waterKeys.day(planning.account, zone ?? 'unresolved'),
    enabled: isWaterBuildEnabled() && Boolean(zone) && !offline,
    retry: false,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => waterService.get(planning.credential(), zone!, signal),
  });
  const recover = useRef(planning.recover);
  recover.current = planning.recover;
  useEffect(() => {
    if (query.error) void recover.current(query.error);
  }, [query.error]);
  /** The server's own switch is off: show nothing about Water. */
  const off = codeOf(query.error) === 'water_not_enabled';
  return {
    water: off ? undefined : query.data,
    off,
    offline,
    planning,
    zone,
    loading: query.isPending && query.fetchStatus === 'fetching',
    failed: Boolean(query.error) && !off,
    refresh: () => query.refetch(),
  };
}

export type WaterProblem = 'offline' | 'not_saved' | 'new_day';

/**
 * Today's glasses, ready to tap. A tap counts at once and is saved right away; quick taps join
 * into one save. If a save fails, the glasses go back to what the server last confirmed.
 */
export function useWaterDay() {
  const { water, offline, planning, zone, loading, failed, refresh } = useWater();
  const client = useQueryClient();
  const [pending, setPending] = useState<{ date: string; glasses: Glasses }>();
  const [problem, setProblem] = useState<{ kind: WaterProblem; at: number }>();
  const wanted = useRef(pending);
  const sending = useRef(false);
  const latest = useRef({ water, offline, planning, zone });
  latest.current = { water, offline, planning, zone };

  const set = useCallback((next: typeof pending) => {
    wanted.current = next;
    setPending(next);
  }, []);
  const fail = useCallback((kind: WaterProblem) => setProblem({ kind, at: Date.now() }), []);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    const { planning: scope, zone: timezone } = latest.current;
    const key = waterKeys.day(scope.account, timezone!);
    try {
      while (wanted.current) {
        const sent = wanted.current;
        const saved = await waterService.setDay(
          scope.credential(),
          sent.date,
          sent.glasses,
          timezone!,
        );
        if (!scope.current()) return;
        await client.cancelQueries({ queryKey: key });
        client.setQueryData<Water>(key, saved);
        if (wanted.current === sent) set(undefined);
      }
    } catch (error) {
      set(undefined);
      if (!scope.current()) return;
      const newDay = codeOf(error) === 'water_day_closed';
      fail(newDay ? 'new_day' : 'not_saved');
      // The answer may have been lost after the save, so ask what is really there.
      await client.invalidateQueries({ queryKey: key });
      await scope.recover(error);
    } finally {
      sending.current = false;
    }
  }, [client, fail, set]);

  /** Fills or empties one glass. Returns what happened, or nothing when it could not start. */
  const toggle = useCallback(
    (glass: number): 'pour' | 'empty' | undefined => {
      const now = latest.current;
      if (!now.water) return undefined;
      if (now.offline) {
        fail('offline');
        return undefined;
      }
      setProblem(undefined);
      const next = new Set(wanted.current?.glasses ?? now.water.filled_glasses);
      const full = next.has(glass);
      if (full) next.delete(glass);
      else next.add(glass);
      set({ date: wanted.current?.date ?? now.water.local_date, glasses: next });
      void flush();
      return full ? 'empty' : 'pour';
    },
    [fail, flush, set],
  );

  const confirmed = water?.filled_glasses;
  const glasses: Glasses | undefined =
    pending?.glasses ?? (confirmed ? new Set(confirmed) : undefined);
  return {
    water,
    glasses,
    count: glasses?.size ?? 0,
    toggle,
    problem,
    total: GLASS_COUNT,
    loading,
    failed,
    refresh,
  };
}

/** Reads again when POS comes back to the front, the day changes or the timezone changes. */
export function useWaterFreshness() {
  const { account } = usePlanning();
  const client = useQueryClient();
  const [, setZone] = useState(resolveTimeZone);
  const marker = useRef(boundaryMarker(new Date(), resolveTimeZone()));
  useEffect(() => {
    const check = (returning: boolean) => {
      const zone = resolveTimeZone();
      const next = boundaryMarker(new Date(), zone);
      const changed = next !== marker.current;
      marker.current = next;
      setZone(zone);
      if (changed || returning) void client.invalidateQueries({ queryKey: waterKeys.all(account) });
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check(true);
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') check(false);
    }, 30_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [account, client]);
}
