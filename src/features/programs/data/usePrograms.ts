import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isProgramsBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { planningRoot, usePlanning } from '@/features/today/PlanningProvider';
import { boundaryMarker, resolveTimeZone } from '@/features/today/time';
import type {
  CreateProgramBody,
  EditProgramBody,
  LogDayBody,
  Program,
  ProgramsOverview,
} from '../types';
import { mapProgramsFailure, type ProgramsFailure } from './failure';
import { programsService } from './service';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const programKeys = {
  all: (account: string) => [...planningRoot, account, 'programs'] as const,
  overview: (account: string, zone: string) =>
    [...programKeys.all(account), zone, 'overview'] as const,
  program: (account: string, zone: string, id: string) =>
    [...programKeys.all(account), zone, 'program', id] as const,
  week: (account: string, zone: string, id: string, number: number) =>
    [...programKeys.all(account), zone, 'week', id, number] as const,
};

const readPolicy = {
  retry: false,
  staleTime: 30_000,
  gcTime: 5 * 60_000,
  networkMode: 'always',
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

function useScope() {
  const planning = usePlanning();
  const connectivity = useAuthenticationConnectivity();
  const zone = resolveTimeZone();
  return { planning, zone, offline: connectivity === 'offline' };
}

function useRecover(error: unknown) {
  const planning = usePlanning();
  const recover = useRef(planning.recover);
  recover.current = planning.recover;
  useEffect(() => {
    if (error) void recover.current(error);
  }, [error]);
}

export type ProgramsState = {
  overview?: ProgramsOverview;
  loading: boolean;
  failure?: ProgramsFailure;
  offline: boolean;
  /** The server's own switch is off: show nothing about Programs. */
  off: boolean;
  refresh: () => void;
};

/** The current program and past ones. Every card and screen shares this one answer. */
export function useProgramsOverview(): ProgramsState {
  const { planning, zone, offline } = useScope();
  const enabled = isProgramsBuildEnabled() && Boolean(zone) && !offline;
  const query = useQuery({
    ...readPolicy,
    queryKey: programKeys.overview(planning.account, zone ?? 'unresolved'),
    enabled,
    queryFn: ({ signal }) => programsService.overview(planning.credential(), zone!, signal),
  });
  useRecover(query.error);
  const failure = query.error ? mapProgramsFailure(query.error) : undefined;
  return {
    overview: query.data,
    loading: enabled && query.isPending,
    failure,
    offline,
    off: failure?.kind === 'off',
    refresh: () => void query.refetch(),
  };
}

/** One program by ID: the current one from the shared answer, a past one from the server. */
export function useProgram(id: string | undefined) {
  const { planning, zone, offline } = useScope();
  const { overview } = useProgramsOverview();
  const current = overview?.current;
  const isCurrent = Boolean(current && (!id || current.id === id));
  const query = useQuery({
    ...readPolicy,
    queryKey: programKeys.program(planning.account, zone ?? 'unresolved', id ?? 'none'),
    enabled: Boolean(id && overview && !isCurrent && zone && !offline),
    queryFn: ({ signal }) => programsService.program(planning.credential(), id!, zone!, signal),
  });
  useRecover(query.error);
  return {
    program: isCurrent ? (current ?? undefined) : query.data,
    failure: !isCurrent && query.error ? mapProgramsFailure(query.error) : undefined,
    refresh: () => void query.refetch(),
  };
}

export function useProgramWeek(program: Program | undefined, number: number) {
  const { planning, zone, offline } = useScope();
  const isCurrent = program?.current_week.number === number;
  const query = useQuery({
    ...readPolicy,
    queryKey: programKeys.week(
      planning.account,
      zone ?? 'unresolved',
      program?.id ?? 'none',
      number,
    ),
    enabled: Boolean(program && !isCurrent && zone && !offline),
    queryFn: ({ signal }) =>
      programsService.week(planning.credential(), program!.id, number, zone!, signal),
  });
  useRecover(query.error);
  return {
    week: isCurrent ? program.current_week : query.data,
    failure: !isCurrent && query.error ? mapProgramsFailure(query.error) : undefined,
    refresh: () => void query.refetch(),
  };
}

type Operation =
  | { type: 'create'; body: CreateProgramBody; key: string }
  | { type: 'edit'; id: string; body: EditProgramBody }
  | { type: 'pause' | 'resume' | 'end'; id: string; version: number }
  | { type: 'log'; id: string; date: string; body: Omit<LogDayBody, 'timezone'> }
  | { type: 'delete'; id: string };

/**
 * Every change to a program. Changes run one after another, so a slow answer can never put older
 * data back on the screen. Nothing is shown as saved before the server confirms it.
 */
export function useProgramActions() {
  const { planning, zone, offline } = useScope();
  const client = useQueryClient();
  const [failure, setFailure] = useState<ProgramsFailure>();
  const key = programKeys.overview(planning.account, zone ?? 'unresolved');
  const mutation = useMutation<Program | undefined, unknown, Operation>({
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    mutationKey: [...programKeys.all(planning.account), 'change'],
    scope: { id: `programs-${planning.account}` },
    mutationFn: async (operation) => {
      if (offline) throw new ApiError('network', 'Programs is offline.');
      const credential = planning.credential();
      const timezone = zone!;
      switch (operation.type) {
        case 'create':
          return programsService.create(credential, operation.body, operation.key);
        case 'edit':
          return programsService.edit(credential, operation.id, operation.body);
        case 'log':
          return programsService.logDay(credential, operation.id, operation.date, {
            ...operation.body,
            timezone,
          });
        case 'delete':
          await programsService.remove(credential, operation.id);
          return undefined;
        default:
          return programsService.act(credential, operation.id, operation.type, {
            timezone,
            expected_version: operation.version,
          });
      }
    },
    onSuccess: async (program, operation) => {
      if (!planning.current()) return;
      await client.cancelQueries({ queryKey: key });
      if (program && operation.type !== 'end')
        client.setQueryData<ProgramsOverview>(key, (old) => ({
          contract_version: '1.0',
          past: old?.past ?? [],
          current: program,
          local_date: program.local_date,
        }));
      // Weeks, and lists that lost or gained a program, are read again.
      await client.invalidateQueries({
        queryKey: programKeys.all(planning.account),
        predicate: ({ queryKey }) => {
          // A deleted program is never asked for again.
          if (operation.type === 'delete' && queryKey[5] === operation.id) return false;
          return queryKey[4] !== 'overview' || ['create', 'end', 'delete'].includes(operation.type);
        },
      });
    },
    onError: async (error) => {
      if (!planning.current()) return;
      const mapped = mapProgramsFailure(error);
      if (['conflict', 'state', 'gone', 'active'].includes(mapped.kind))
        await client.invalidateQueries({ queryKey: programKeys.all(planning.account) });
      await planning.recover(error);
    },
  });
  return {
    failure,
    clearFailure: () => setFailure(undefined),
    /** Resolves true once the server confirmed. Never throws. */
    run: async (operation: Operation): Promise<boolean> => {
      setFailure(undefined);
      try {
        await mutation.mutateAsync(operation);
        return true;
      } catch (error) {
        setFailure(mapProgramsFailure(error));
        return false;
      }
    },
  };
}

/** Reads again when POS comes back to the front, the day changes or the timezone changes. */
export function useProgramsFreshness() {
  const planning = usePlanning();
  const client = useQueryClient();
  const [, setZone] = useState(resolveTimeZone);
  const marker = useRef(boundaryMarker(new Date(), resolveTimeZone()));
  useEffect(() => {
    if (!isProgramsBuildEnabled()) return;
    const check = (returning: boolean) => {
      const zone = resolveTimeZone();
      const next = boundaryMarker(new Date(), zone);
      const changed = next !== marker.current;
      marker.current = next;
      setZone(zone);
      if (changed || returning)
        void client.invalidateQueries({ queryKey: programKeys.all(planning.account) });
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
  }, [client, planning.account]);
}
