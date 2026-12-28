import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useTraining } from '../TrainingContext';
import { asWorkout, withUnsent } from '../logic/training';
import type { Workout } from '../types';
import { mapWorkoutFailure } from './failure';
import { workoutKeys } from './keys';
import { workoutService } from './service';
import { useWorkout } from './useWorkout';

/** Finished workouts, newest first. The last 40 are there already; older ones come when asked. */
export function useHistory() {
  const planning = usePlanning();
  const offline = useAuthenticationConnectivity() === 'offline';
  const { overview, ...state } = useWorkout();
  const { unsent } = useTraining();
  const [older, setOlder] = useState(false);
  const pages = useInfiniteQuery({
    queryKey: workoutKeys.pages(planning.account),
    enabled: older && !offline,
    retry: false,
    staleTime: 30_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      workoutService.history(planning.credential(), pageParam, signal),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const workouts = useMemo(() => {
    if (!overview) return undefined;
    const known = new Map<string, Workout>();
    for (const workout of [
      ...overview.recent_workouts,
      ...(pages.data?.pages.flatMap((page) => page.items) ?? []),
    ])
      if (!known.has(workout.id)) known.set(workout.id, workout);
    return withUnsent({ ...overview, recent_workouts: [...known.values()] }, unsent)
      .recent_workouts;
  }, [overview, pages.data, unsent]);
  return {
    ...state,
    overview,
    workouts,
    hasOlder: pages.data ? pages.hasNextPage : Boolean(overview?.has_more_workouts),
    loadingOlder: pages.isFetching,
    olderFailure:
      older && pages.error && !pages.isFetching ? mapWorkoutFailure(pages.error, true) : undefined,
    loadOlder: () => {
      if (!older) setOlder(true);
      else if (pages.data) void pages.fetchNextPage();
      else void pages.refetch();
    },
  };
}

/** One finished workout. Older ones are read from the server. */
export function useRecord(id: string | undefined) {
  const planning = usePlanning();
  const offline = useAuthenticationConnectivity() === 'offline';
  const state = useWorkout();
  const { unsent, ready } = useTraining();
  const recent = state.overview?.recent_workouts.find((workout) => workout.id === id);
  const waiting = unsent.find((item) => item.id === id);
  const query = useQuery({
    queryKey: [...workoutKeys.older(planning.account), 'one', id ?? ''],
    enabled: Boolean(id && ready && !state.loading && !recent && !waiting && !offline),
    retry: false,
    staleTime: 30_000,
    networkMode: 'always',
    queryFn: ({ signal }) => workoutService.workout(planning.credential(), id!, signal),
  });
  const workout =
    recent ?? (waiting ? asWorkout(waiting, state.overview?.plan ?? null) : query.data);
  const failure = query.error ? mapWorkoutFailure(query.error, true) : undefined;
  return {
    ...state,
    workout,
    waiting,
    /** The phone's copy has no notes. Saving it back would delete them on the server. */
    canChange: Boolean(waiting) || !(state.fromCopy && recent),
    reading: !workout && (state.loading || !ready || query.isFetching),
    failure: failure ?? state.failure,
    retry: () => {
      state.refresh();
      if (query.isError) void query.refetch();
    },
  };
}
