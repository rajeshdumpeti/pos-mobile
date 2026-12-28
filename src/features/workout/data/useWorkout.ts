import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isWorkoutBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { planningRoot, usePlanning } from '@/features/today/PlanningProvider';
import { boundaryMarker, localDate, resolveTimeZone } from '@/features/today/time';
import { buildSchedule, type Schedule } from '../logic/schedule';
import { defaultWeightUnit } from '../logic/units';
import type { SavePlanBody, WeightUnit, WorkoutOverview } from '../types';
import { mapWorkoutFailure, type WorkoutFailure } from './failure';
import { workoutService } from './service';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const workoutKeys = {
  all: (account: string) => [...planningRoot, account, 'workout'] as const,
  overview: (account: string, zone: string) =>
    [...workoutKeys.all(account), 'overview', zone] as const,
  overviews: (account: string) => [...workoutKeys.all(account), 'overview'] as const,
};

function useScope() {
  const planning = usePlanning();
  const connectivity = useAuthenticationConnectivity();
  return { planning, zone: resolveTimeZone(), offline: connectivity === 'offline' };
}

export type WorkoutState = {
  overview?: WorkoutOverview;
  schedule?: Schedule;
  /** The phone's own date: a day can change while POS is open. */
  today: string;
  loading: boolean;
  failure?: WorkoutFailure;
  offline: boolean;
  /** The server's own switch is off: show nothing about Workout. */
  off: boolean;
  refresh: () => void;
};

/** The plan and the last workouts. Every card and screen shares this one answer. */
export function useWorkout(): WorkoutState {
  const { planning, zone, offline } = useScope();
  const enabled = isWorkoutBuildEnabled() && Boolean(zone) && !offline;
  const query = useQuery({
    queryKey: workoutKeys.overview(planning.account, zone ?? 'unresolved'),
    enabled,
    retry: false,
    staleTime: 30_000,
    // A plan already on the screen stays there while the signal is gone.
    gcTime: Infinity,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => workoutService.overview(planning.credential(), zone!, signal),
  });
  const recover = useRef(planning.recover);
  recover.current = planning.recover;
  useEffect(() => {
    if (query.error) void recover.current(query.error);
  }, [query.error]);
  const today = localDate(new Date(), zone ?? 'UTC');
  const schedule = useMemo(
    () => (query.data ? buildSchedule(query.data, today, zone ?? 'UTC') : undefined),
    [query.data, today, zone],
  );
  const failure = query.error ? mapWorkoutFailure(query.error, true) : undefined;
  return {
    overview: query.data,
    schedule,
    today,
    loading: enabled && query.isPending,
    failure,
    offline,
    off: failure?.kind === 'off',
    refresh: () => void query.refetch(),
  };
}

/** kg or lb for a first plan: what was chosen at sign-up, or else what the phone's region uses. */
export function useFirstUnit(needed = true): WeightUnit {
  const { planning, offline } = useScope();
  const query = useQuery({
    queryKey: [...workoutKeys.all(planning.account), 'sign-up-unit'],
    enabled: needed && !offline,
    retry: false,
    staleTime: Infinity,
    networkMode: 'always',
    queryFn: ({ signal }) => workoutService.signUpUnit(planning.credential(), signal),
  });
  return query.data ?? defaultWeightUnit();
}

type Operation = { type: 'save'; body: SavePlanBody } | { type: 'delete'; version: number };

/**
 * Changes to the plan. They run one after another, so a slow answer can never put an older plan
 * back on the screen. Nothing is shown as saved before the server confirms it.
 */
export function usePlanActions() {
  const { planning, zone, offline } = useScope();
  const client = useQueryClient();
  const [failure, setFailure] = useState<WorkoutFailure>();
  const key = workoutKeys.overview(planning.account, zone ?? 'unresolved');
  const mutation = useMutation<WorkoutOverview, unknown, Operation>({
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    mutationKey: [...workoutKeys.all(planning.account), 'change'],
    scope: { id: `workout-${planning.account}` },
    mutationFn: async (operation) => {
      if (offline) throw new ApiError('network', 'Workout is offline.');
      return operation.type === 'save'
        ? workoutService.savePlan(planning.credential(), operation.body)
        : workoutService.deletePlan(planning.credential(), zone!, operation.version);
    },
    onSuccess: async (overview) => {
      if (!planning.current()) return;
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, overview);
    },
    onError: async (error) => {
      if (!planning.current()) return;
      if (['conflict', 'gone'].includes(mapWorkoutFailure(error).kind))
        await client.invalidateQueries({ queryKey: workoutKeys.overviews(planning.account) });
      await planning.recover(error);
    },
  });
  return {
    failure,
    busy: mutation.isPending,
    clearFailure: () => setFailure(undefined),
    /** Resolves true once the server confirmed. Never throws. */
    run: async (operation: Operation): Promise<boolean> => {
      setFailure(undefined);
      try {
        await mutation.mutateAsync(operation);
        return true;
      } catch (error) {
        setFailure(mapWorkoutFailure(error));
        return false;
      }
    },
  };
}

/** Reads again when POS comes back to the front, the day or timezone changes, or signal returns. */
export function useWorkoutFreshness() {
  const { planning, offline } = useScope();
  const client = useQueryClient();
  const [, setMarker] = useState('');
  const marker = useRef(boundaryMarker(new Date(), resolveTimeZone()));
  const wasOffline = useRef(offline);
  const { account } = planning;
  useEffect(() => {
    if (wasOffline.current && !offline)
      void client.invalidateQueries({ queryKey: workoutKeys.overviews(account) });
    wasOffline.current = offline;
  }, [account, client, offline]);
  useEffect(() => {
    const check = (returning: boolean) => {
      const next = boundaryMarker(new Date(), resolveTimeZone());
      const changed = next !== marker.current;
      marker.current = next;
      setMarker(next);
      if (changed || returning)
        void client.invalidateQueries({ queryKey: workoutKeys.overviews(account) });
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
