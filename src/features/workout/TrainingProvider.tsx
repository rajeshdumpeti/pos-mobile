import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isRemindersBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { usePlanning } from '@/features/today/PlanningProvider';
import { resolveTimeZone } from '@/features/today/time';
import { TrainingState, type TrainingContext } from './TrainingContext';
import { TrainingReminders, setTrainingReminders } from './TrainingReminders';
import { mapDeletingFailure, mapSendingFailure } from './data/failure';
import { nothingOnPhone, phoneStore, type OnPhone } from './data/phoneStore';
import { workoutService } from './data/service';
import { workoutKeys } from './data/keys';
import { REST_REMINDER_TYPE, restReminder } from './logic/restReminder';
import { asBody, counts, endRest, finish, type Training, type Unsent } from './logic/training';
import type { Workout, WorkoutOverview, WorkoutPage } from './types';

const HOUR = 3_600_000;
async function ring(restUntil: number | null, watching: boolean) {
  const now = Date.now();
  await getAppReminderEngine().reconcile(
    REST_REMINDER_TYPE.id,
    { from: new Date(now).toISOString(), to: new Date(now + HOUR).toISOString() },
    restReminder(restUntil, now, watching),
  );
}

/**
 * Holds the workout that is happening, above all screens, so leaving the gym screen is only a
 * pause. Every change is on the phone at once. Finished workouts go to the server, and wait on the
 * phone while there is no signal.
 */
export function TrainingProvider({ children }: { children: ReactNode }) {
  return isWorkoutBuildEnabled() ? (
    <TrainingOn>{children}</TrainingOn>
  ) : (
    <>
      <TrainingOff />
      {children}
    </>
  );
}
/** Takes back what an earlier build may have left waiting. */
function TrainingOff() {
  useEffect(() => {
    if (!isRemindersBuildEnabled()) return;
    void ring(null, false);
    void setTrainingReminders(null);
  }, []);
  return null;
}

type State = OnPhone & {
  /** What was there before the last big step. */
  before?: { id: number; text: string; back: () => void };
};

function TrainingOn({ children }: { children: ReactNode }) {
  const planning = usePlanning();
  const { account } = planning;
  const client = useQueryClient();
  const offline = useAuthenticationConnectivity() === 'offline';
  const watching = usePathname().endsWith('/training');
  const [state, setState] = useState<State>(nothingOnPhone);
  const [ready, setReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [phoneFull, setPhoneFull] = useState(false);
  const latest = useRef(state);
  const undoId = useRef(0);
  const scope = useRef({ planning, offline });
  scope.current = { planning, offline };

  const put = useCallback((next: State) => {
    latest.current = next;
    setState(next);
  }, []);

  /* ---------- on the phone ---------- */
  useEffect(() => {
    let active = true;
    void phoneStore.load(account).then((saved) => {
      if (!active) return;
      // A workout that was started while loading wins. Waiting ones are always kept.
      const now = latest.current;
      put({
        ...now,
        training: now.training ?? saved.training,
        restSeconds: now.restSeconds ?? saved.restSeconds,
        unsent: [
          ...saved.unsent.filter((item) => !now.unsent.some((one) => one.id === item.id)),
          ...now.unsent,
        ],
      });
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [account, put]);
  const { training, unsent, restSeconds, before } = state;
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void phoneStore
      .save(account, { training, unsent, restSeconds })
      .then((kept) => active && setPhoneFull(!kept));
    return () => {
      active = false;
    };
  }, [account, ready, restSeconds, training, unsent]);

  /* ---------- the phone rings when the rest is over ---------- */
  const restUntil = training?.restUntil ?? null;
  useEffect(() => {
    if (ready && isRemindersBuildEnabled()) void ring(restUntil, watching);
  }, [ready, restUntil, watching]);

  /* ---------- to the server ---------- */
  /** The newest version of one workout, or that it is gone. */
  const store = useCallback(
    (id: string, workout?: Workout) => {
      const zone = resolveTimeZone();
      const key = workoutKeys.overview(account, zone ?? 'unresolved');
      client.setQueryData<WorkoutOverview>(
        key,
        (old) =>
          old
            ? {
                ...old,
                recent_workouts: [
                  ...(workout ? [workout] : []),
                  ...old.recent_workouts.filter((item) => item.id !== id),
                ].sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at)),
              }
            : old,
        // Its age stays, so the copy from the phone is still known as a copy.
        { updatedAt: client.getQueryState(key)?.dataUpdatedAt },
      );
      client.setQueryData<InfiniteData<WorkoutPage>>(workoutKeys.pages(account), (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                items: page.items.flatMap((item) =>
                  item.id !== id ? [item] : workout ? [workout] : [],
                ),
              })),
            }
          : old,
      );
    },
    [account, client],
  );
  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: workoutKeys.overviews(account) }),
      client.invalidateQueries({ queryKey: workoutKeys.older(account) }),
    ]);
  }, [account, client]);
  const busy = useRef<Promise<void>>(undefined);
  /** Something asked to send while the last sending was ending. */
  const again = useRef(false);
  const send = useCallback((): Promise<void> => {
    const one = async (item: Unsent) => {
      const { credential, current } = scope.current.planning;
      const timezone = resolveTimeZone();
      if (!timezone) throw new ApiError('configuration', 'The timezone is unavailable.');
      const body = {
        timezone,
        ...item.body,
        ...(item.version && { expected_version: item.version }),
      };
      let saved: Workout;
      try {
        saved = await workoutService.saveWorkout(credential(), item.id, body);
      } catch (error) {
        const code = error instanceof ApiError ? error.metadata.code : undefined;
        if (code !== 'workout_version_conflict') throw error;
        // An earlier answer got lost, and a note was written since. This phone has the newest.
        const { version } = await workoutService.workout(credential(), item.id);
        saved = await workoutService.saveWorkout(credential(), item.id, {
          ...body,
          expected_version: version,
        });
      }
      if (!current()) return;
      store(saved.id, saved);
      const now = latest.current;
      put({
        ...now,
        // Changed while it was on its way: it stays, and goes again.
        unsent: now.unsent.filter((next) => next.id !== item.id || next.body !== item.body),
      });
    };
    const all = async () => {
      const refused = new Set<string>();
      for (;;) {
        const item = latest.current.unsent.find((next) => !refused.has(next.id));
        if (!item || !scope.current.planning.current()) return;
        try {
          await one(item);
        } catch (error) {
          if (!scope.current.planning.current()) return;
          const { waits, message } = mapSendingFailure(error);
          const now = latest.current;
          put({
            ...now,
            unsent: now.unsent.map(({ refused: _old, ...next }) =>
              next.id === item.id && !waits ? { ...next, refused: message } : next,
            ),
          });
          await scope.current.planning.recover(error);
          // Without a signal the others would not arrive either.
          if (waits) return;
          refused.add(item.id);
        }
      }
    };
    if (scope.current.offline || latest.current.unsent.length === 0) return Promise.resolve();
    if (busy.current) {
      again.current = true;
      return busy.current;
    }
    busy.current = (async () => {
      setSending(true);
      try {
        do {
          again.current = false;
          await all();
          await refresh();
        } while (again.current && latest.current.unsent.length > 0 && !scope.current.offline);
      } finally {
        busy.current = undefined;
        setSending(false);
      }
    })();
    return busy.current;
  }, [put, refresh, store]);

  // By itself when POS opens, comes back to the front, or the signal is back.
  useEffect(() => {
    if (ready && !offline) void send();
  }, [offline, ready, send]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void send();
    });
    return () => subscription.remove();
  }, [send]);

  const value = useMemo<TrainingContext>(() => {
    const change: TrainingContext['change'] = (next) => {
      const now = latest.current;
      if (now.training)
        put({ ...now, training: next(now.training, Date.now()), before: undefined });
    };
    const undoable = (text: string, back: () => void) => {
      undoId.current += 1;
      return { id: undoId.current, text, back };
    };
    const remember = (text: string, next: Training | null) => {
      const now = latest.current;
      const was = now.training;
      if (was)
        put({
          ...now,
          training: next,
          before: undoable(text, () =>
            put({ ...latest.current, training: was, before: undefined }),
          ),
        });
    };
    /** Puts a finished workout in the line to the server, in place of an older one. */
    const queue = (next: Unsent, undo?: State['before']) => {
      const now = latest.current;
      put({
        ...now,
        unsent: [...now.unsent.filter((item) => item.id !== next.id), next],
        before: undo,
      });
      void send();
    };
    const correct: TrainingContext['correct'] = (workout, undo) => {
      const waiting = latest.current.unsent.find((item) => item.id === workout.id);
      const version = waiting ? waiting.version : workout.version;
      queue(
        // One that never arrived is still new for the server.
        { id: workout.id, body: asBody(workout), ...(version && { version }) },
        undo && undoable(undo.text, () => correct(undo.was)),
      );
    };
    return {
      training,
      ready,
      unsent,
      sending,
      phoneFull,
      restSeconds,
      setRestSeconds: (seconds) => put({ ...latest.current, restSeconds: seconds }),
      start: (next) => {
        // One at a time: a workout that is going on is never replaced.
        if (!latest.current.training) put({ ...latest.current, training: next, before: undefined });
      },
      change,
      changeWithUndo: (text, next) => {
        const now = latest.current.training;
        if (now) remember(text, next(now, Date.now()));
      },
      discard: () => remember('Workout deleted', null),
      finish: () => {
        const now = latest.current;
        if (!now.training || counts(now.training).done === 0) return undefined;
        const { id } = now.training;
        const body = finish(endRest(now.training), Date.now());
        put({ ...now, training: null, before: undefined, unsent: [...now.unsent, { id, body }] });
        void send();
        return id;
      },
      undo: before && { id: before.id, text: before.text },
      takeBack: () => {
        const now = latest.current;
        now.before?.back();
      },
      forgetUndo: () => put({ ...latest.current, before: undefined }),
      send,
      correct,
      remove: async (workout) => {
        // One that is on its way right now is waited for, so it can't come back afterwards.
        await busy.current;
        const { id } = workout;
        const waiting = latest.current.unsent.find((item) => item.id === id);
        const { credential, current, recover } = scope.current.planning;
        const isNew = waiting && !waiting.version;
        if (!isNew || !scope.current.offline)
          try {
            if (scope.current.offline) throw new ApiError('network', 'Workout is offline.');
            await workoutService.deleteWorkout(credential(), id);
          } catch (error) {
            const code = error instanceof ApiError ? error.metadata.code : undefined;
            // Already gone, or never arrived: that is what was asked for.
            if (code !== 'workout_not_found') {
              if (current()) await recover(error);
              return mapDeletingFailure(error);
            }
          }
        if (!current()) return undefined;
        const now = latest.current;
        put({
          ...now,
          unsent: now.unsent.filter((item) => item.id !== id),
          before: undoable('Workout deleted', () => queue({ id, body: asBody(workout) })),
        });
        store(id);
        void refresh();
        return undefined;
      },
      dropUnsent: (id) => {
        const now = latest.current;
        put({ ...now, unsent: now.unsent.filter((item) => item.id !== id) });
      },
    };
  }, [before, phoneFull, put, ready, refresh, restSeconds, send, sending, store, training, unsent]);
  return (
    <TrainingState.Provider value={value}>
      <TrainingReminders />
      {children}
    </TrainingState.Provider>
  );
}
