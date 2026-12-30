import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isFocusBuildEnabled, isReviewBuildEnabled, isWaterBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { mapPlanningFailure } from '@/features/today/failure';
import { planningKeys, usePlanning } from '@/features/today/PlanningProvider';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { useTodayPreferences } from '@/features/today/board/data/preferences';
import { useWaterPreferences } from '@/features/water/data/preferences';
import { useWorkout } from '@/features/workout/data/useWorkout';
import { weekStart } from '@/features/workout/logic/dates';
import { defaultWeightUnit } from '@/features/workout/logic/units';
import { factsOf } from '../logic/facts';
import { reviewService } from './service';
import { useWeekFood } from './useWeekFood';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const reviewKeys = {
  all: (account: string) => [...planningKeys.account(account), 'review'] as const,
  week: (account: string, zone: string, start: string) =>
    [...reviewKeys.all(account), zone, start] as const,
};

export const thisWeek = () => weekStart(localDate(new Date(), resolveTimeZone() ?? 'UTC'));

/**
 * One week: what the server knows, joined with the workouts the phone already has. A part that is
 * off, or hidden on Today, is not in it.
 */
export function useReviewWeek(start: string, wanted = true) {
  const planning = usePlanning();
  const offline = useAuthenticationConnectivity() === 'offline';
  const zone = resolveTimeZone();
  const enabled = wanted && isReviewBuildEnabled() && Boolean(zone) && !offline;
  const query = useQuery({
    queryKey: reviewKeys.week(planning.account, zone ?? 'unresolved', start),
    enabled,
    retry: false,
    staleTime: 10_000,
    gcTime: 5 * 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => reviewService.week(planning.credential(), start, zone!, signal),
  });
  const recover = useRef(planning.recover);
  recover.current = planning.recover;
  useEffect(() => {
    if (query.error) void recover.current(query.error);
  }, [query.error]);
  // Something may have been finished in another tab meanwhile.
  const again = useRef<() => void>(undefined);
  again.current = () => {
    if (enabled && query.isStale && !query.isFetching) void query.refetch();
  };
  useFocusEffect(useCallback(() => again.current?.(), []));

  const waterChoice = useWaterPreferences(planning.account);
  const today = useTodayPreferences(planning.account);
  const workout = useWorkout();
  const showWorkout = today.ready && !today.hideTraining && !workout.off;
  const food = useWeekFood(start, today.ready && !today.hideFood);
  const facts = useMemo(
    () =>
      query.data && zone
        ? factsOf(query.data, zone, {
            showWater: isWaterBuildEnabled() && !waterChoice.hidden,
            showFocus: isFocusBuildEnabled(),
            workout:
              showWorkout && workout.overview && workout.schedule
                ? { overview: workout.overview, schedule: workout.schedule }
                : undefined,
            food,
          })
        : undefined,
    [food, query.data, showWorkout, waterChoice.hidden, workout.overview, workout.schedule, zone],
  );
  const failure = query.error ? mapPlanningFailure(query.error) : undefined;
  const off =
    !isReviewBuildEnabled() ||
    (query.error instanceof ApiError && query.error.metadata.code === 'review_not_enabled');
  return {
    week: query.data,
    facts,
    unit: workout.overview?.plan?.weight_unit ?? defaultWeightUnit(),
    zone,
    offline,
    /** The server's own switch is off. */
    off,
    failure: off ? undefined : failure,
    loading: enabled && (query.isPending || (workout.loading && !workout.overview)),
    refresh: async () => {
      if (!enabled) return;
      workout.refresh();
      await query.refetch();
    },
  };
}
export type ReviewState = ReturnType<typeof useReviewWeek>;
