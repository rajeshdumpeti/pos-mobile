import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isWorkoutBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { onboardingKey } from '@/features/onboarding/data/keys';
import type { AboutYou, OnboardingResource } from '@/features/onboarding/types';
import { usePlanning } from '@/features/today/PlanningProvider';
import { boundaryMarker, localDate, resolveTimeZone } from '@/features/today/time';
import { buildSchedule, type Schedule } from '../logic/schedule';
import { defaultWeightUnit } from '../logic/units';
import type {
  DayChange,
  NextTargetValues,
  RestNote,
  SavePlanBody,
  SetupValues,
  WeightUnit,
  WorkoutOverview,
} from '../types';
import { useTraining } from '../TrainingContext';
import { withUnsent } from '../logic/training';
import { workoutKeys } from './keys';
import { mapWorkoutFailure, type WorkoutFailure } from './failure';
import { workoutService } from './service';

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
  /** Only the phone's own copy so far. It has no notes, so finished workouts can't be changed. */
  fromCopy: boolean;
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
  const { unsent } = useTraining();
  // A finished workout counts at once, also while it still waits for the signal.
  const overview = useMemo(
    () => (query.data ? withUnsent(query.data, unsent) : undefined),
    [query.data, unsent],
  );
  const schedule = useMemo(
    () => (overview ? buildSchedule(overview, today, zone ?? 'UTC') : undefined),
    [overview, today, zone],
  );
  const failure = query.error ? mapWorkoutFailure(query.error, true) : undefined;
  return {
    overview,
    schedule,
    today,
    loading: enabled && query.isPending,
    failure,
    offline,
    fromCopy: Boolean(query.data) && query.dataUpdatedAt === 0,
    off: failure?.kind === 'off',
    refresh: () => void query.refetch(),
  };
}

/** kg or lb without a plan: what was chosen at sign-up, or else what the phone's region uses. */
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

/** What was told in onboarding. Undefined until it is known, and when it can't be read. */
export function useAboutYou(needed = true): AboutYou | undefined {
  const { planning, offline } = useScope();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: [...workoutKeys.all(planning.account), 'about-you'],
    enabled: needed && !offline,
    retry: false,
    // It can be changed in Profile at any time.
    staleTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    // Right after onboarding it is already on the phone.
    initialData: () =>
      client.getQueryData<OnboardingResource>(onboardingKey(planning.account))?.about_you,
    queryFn: ({ signal }) => workoutService.aboutYou(planning.credential(), signal),
  });
  return needed ? query.data : undefined;
}

type Operation =
  | { type: 'save'; body: SavePlanBody }
  | { type: 'delete'; version: number }
  | { type: 'days'; changes: readonly DayChange[] }
  | { type: 'rest'; rest: RestNote }
  /** What was prepared for one day. */
  | { type: 'setup'; date: string; setup: SetupValues }
  /** The person's own numbers for next time. Without values the coach decides again. */
  | { type: 'target'; key: string; values?: NextTargetValues };

/**
 * Changes to the plan, its days and the next numbers. They run one after another, so a slow answer can never put an older plan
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
      if (!zone) throw new ApiError('configuration', 'The timezone is unavailable.');
      const token = planning.credential();
      switch (operation.type) {
        case 'save':
          return workoutService.savePlan(token, operation.body);
        case 'delete':
          return workoutService.deletePlan(token, zone, operation.version);
        case 'days':
          return workoutService.changeDays(token, zone, operation.changes);
        case 'rest':
          return workoutService.saveRestNote(token, zone, operation.rest);
        case 'setup':
          return workoutService.saveDaySetup(token, zone, operation.date, operation.setup);
        case 'target':
          return operation.values
            ? workoutService.saveNextTarget(token, zone, operation.key, operation.values)
            : workoutService.deleteNextTarget(token, zone, operation.key);
      }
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
