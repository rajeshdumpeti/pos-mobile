import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isFoodBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { usePlanning } from '@/features/today/PlanningProvider';
import { wallClock } from '@/features/today/presentation';
import { boundaryMarker, localDate, resolveTimeZone } from '@/features/today/time';
import { minutesOf } from '@/features/workout/logic/clock';
import { FoodState, type FoodContext } from './FoodContext';
import { mapReadingFailure, mapSavingFailure, mapSendingProblem } from './data/failure';
import { foodKeys } from './data/keys';
import { foodPhoneStore, nothingWaits, type Waiting, type WaitingEntry } from './data/phoneStore';
import { foodService } from './data/service';
import { addToWaiting, deleteInWaiting, withWaiting } from './logic/waiting';
import type { FoodOverview } from './types';

/** The most the server takes at once. */
const AT_ONCE = 30;

/**
 * Holds Food above all screens. What was eaten is on the phone at once and goes to the server by
 * itself; without a signal it waits here and nothing is typed again.
 */
export function FoodProvider({ children }: { children: ReactNode }) {
  return isFoodBuildEnabled() ? <FoodOn>{children}</FoodOn> : children;
}

const none: readonly string[] = [];

function FoodOn({ children }: { children: ReactNode }) {
  const planning = usePlanning();
  const { account } = planning;
  const client = useQueryClient();
  const offline = useAuthenticationConnectivity() === 'offline';
  const [zone, setZone] = useState(resolveTimeZone);
  const [marker, setMarker] = useState(() => boundaryMarker(new Date(), zone));
  const [waiting, setWaiting] = useState(nothingWaits);
  const [ready, setReady] = useState(false);
  const [phoneFull, setPhoneFull] = useState(false);
  const [justAdded, setJustAdded] = useState(none);
  const latest = useRef(waiting);
  const scope = useRef({ planning, offline, zone });
  scope.current = { planning, offline, zone };
  const key = useMemo(() => foodKeys.overview(account, zone ?? 'unresolved'), [account, zone]);

  /* ---------- what the server knows ---------- */
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(zone) && !offline,
    retry: false,
    staleTime: 30_000,
    gcTime: 10 * 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => foodService.overview(planning.credential(), zone!, signal),
  });
  const failure = query.error ? mapReadingFailure(query.error) : undefined;
  const off = failure?.kind === 'off';
  useEffect(() => {
    if (query.error) void scope.current.planning.recover(query.error);
  }, [query.error]);
  const update = useCallback(
    (change: (old: FoodOverview) => FoodOverview) =>
      client.setQueryData<FoodOverview>(key, (old) => (old ? change(old) : old)),
    [client, key],
  );
  const refresh = useCallback(
    () => client.invalidateQueries({ queryKey: foodKeys.all(account) }),
    [account, client],
  );

  /* ---------- on the phone ---------- */
  const put = useCallback((next: Waiting) => {
    latest.current = next;
    setWaiting(next);
  }, []);
  useEffect(() => {
    let active = true;
    void foodPhoneStore.load(account).then((saved) => {
      if (!active) return;
      const now = latest.current;
      const here = new Set([...now.entries.map((one) => one.entry.id), ...now.deleted]);
      // Something done while loading wins. The rest is always kept.
      put({
        entries: [...saved.entries.filter((one) => !here.has(one.entry.id)), ...now.entries],
        deleted: [...saved.deleted.filter((id) => !here.has(id)), ...now.deleted],
      });
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [account, put]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void foodPhoneStore.save(account, waiting).then((kept) => active && setPhoneFull(!kept));
    return () => {
      active = false;
    };
  }, [account, ready, waiting]);

  /* ---------- to the server ---------- */
  const busy = useRef(false);
  const again = useRef(false);
  const send = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    const { planning: person } = scope.current;
    /** Answers whether there is a point in going on. */
    const attempt = async (work: () => Promise<void>, refused: (message: string) => void) => {
      try {
        await work();
        return true;
      } catch (error) {
        if (!person.current()) return false;
        const problem = mapSendingProblem(error);
        if (problem.kind === 'refused') refused(problem.message);
        else if (problem.kind === 'gone') refused('');
        else {
          await person.recover(error);
          return false;
        }
        return true;
      }
    };
    const save = async (group: WaitingEntry[]) => {
      const saved = await foodService.saveEntries(
        person.credential(),
        scope.current.zone!,
        group.map(({ entry, isNew }) => ({ ...entry, is_new: isNew })),
      );
      if (!person.current()) return;
      await client.cancelQueries({ queryKey: key });
      update((old) => ({
        ...old,
        entries: withWaiting(old.entries, {
          entries: saved.map((entry) => ({ entry, isNew: false })),
          deleted: [],
        }),
      }));
      // Changed again while it was on its way: it stays, but the server knows it now.
      const sent = new Set(group);
      const ids = new Set(group.map((one) => one.entry.id));
      put({
        ...latest.current,
        entries: latest.current.entries
          .filter((one) => !sent.has(one))
          .map((one) => (ids.has(one.entry.id) ? { ...one, isNew: false } : one)),
      });
    };
    try {
      do {
        again.current = false;
        for (;;) {
          if (scope.current.offline || !scope.current.zone || !person.current()) return;
          const [id] = latest.current.deleted;
          if (id) {
            const drop = () =>
              put({
                ...latest.current,
                deleted: latest.current.deleted.filter((one) => one !== id),
              });
            const go = await attempt(async () => {
              await foodService.deleteEntry(person.credential(), id);
              if (!person.current()) return;
              await client.cancelQueries({ queryKey: key });
              update((old) => ({ ...old, entries: old.entries.filter((one) => one.id !== id) }));
              drop();
            }, drop);
            if (!go) return;
            continue;
          }
          const group = latest.current.entries.filter((one) => !one.refused).slice(0, AT_ONCE);
          if (!group.length) break;
          let alone = false;
          const mark = (one: WaitingEntry, message: string) =>
            put({
              ...latest.current,
              entries: latest.current.entries.flatMap((item) =>
                item !== one ? [item] : message ? [{ ...item, refused: message }] : [],
              ),
            });
          const go = await attempt(
            () => save(group),
            (message) => {
              if (group.length === 1) mark(group[0]!, message);
              else alone = true;
            },
          );
          if (!go) return;
          // One of them was refused. Each goes alone, so the good ones still arrive.
          if (alone)
            for (const one of group)
              if (
                latest.current.entries.includes(one) &&
                !(await attempt(
                  () => save([one]),
                  (message) => mark(one, message),
                ))
              )
                return;
        }
      } while (again.current);
    } finally {
      busy.current = false;
    }
  }, [client, key, put, update]);

  const hasWork = waiting.deleted.length > 0 || waiting.entries.some((one) => !one.refused);
  // By itself when POS opens, comes back to the front, or the signal is back.
  useEffect(() => {
    if (ready && !offline && hasWork) void send();
  }, [hasWork, offline, ready, send, waiting]);

  /* ---------- a new day, another timezone, coming back ---------- */
  const lastMarker = useRef(marker);
  useEffect(() => {
    const check = (returning: boolean) => {
      const place = resolveTimeZone();
      const next = boundaryMarker(new Date(), place);
      const changed = next !== lastMarker.current;
      lastMarker.current = next;
      setZone(place);
      setMarker(next);
      if (changed || returning) void refresh();
      if (returning) void send();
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
  }, [refresh, send]);

  /* ---------- goals, own foods, saved meals: these need a signal ---------- */
  const direct = useCallback(
    async <T,>(work: (credential: string) => Promise<T>, store: (value: T) => void) => {
      const { planning: person } = scope.current;
      try {
        const value = await work(person.credential());
        if (!person.current()) return undefined;
        await client.cancelQueries({ queryKey: key });
        store(value);
        void refresh();
        return undefined;
      } catch (error) {
        void person.recover(error);
        return mapSavingFailure(error);
      }
    },
    [client, key, refresh],
  );

  const tryAgain = useCallback(() => {
    if (latest.current.entries.some((one) => one.refused))
      put({
        ...latest.current,
        entries: latest.current.entries.map(({ entry, isNew }) => ({ entry, isNew })),
      });
    else void send();
  }, [put, send]);

  const today = useMemo(
    // The marker changes at midnight and in another timezone.
    () => (marker ? localDate(new Date(), zone ?? 'UTC') : ''),
    [marker, zone],
  );
  const overview = off ? undefined : query.data;
  const saved = overview?.entries;
  const entries = useMemo(() => withWaiting(saved ?? [], waiting), [saved, waiting]);
  const value = useMemo<FoodContext>(
    () => ({
      off,
      overview,
      today,
      zone: zone ?? 'UTC',
      now: () => minutesOf(wallClock(new Date(), scope.current.zone ?? 'UTC')),
      entries,
      waiting,
      loading: query.isPending && query.fetchStatus === 'fetching',
      offline,
      failure: off ? undefined : failure,
      phoneFull,
      refresh,
      add: (added) => {
        put(addToWaiting(latest.current, added, true));
        setJustAdded(added.map((entry) => entry.id));
      },
      change: (entry) => put(addToWaiting(latest.current, [entry], false)),
      remove: (id) => put(deleteInWaiting(latest.current, id)),
      retry: () => {
        tryAgain();
        void refresh();
      },
      saveSettings: (settings) =>
        direct(
          (credential) => foodService.saveSettings(credential, settings),
          (next) => {
            update((old) => ({ ...old, settings: next }));
            // Food that was added before there were goals can go now.
            tryAgain();
          },
        ),
      saveOwnFood: (food) =>
        direct(
          (credential) => foodService.saveOwnFood(credential, food),
          (next) =>
            update((old) => ({
              ...old,
              own_foods: [next, ...old.own_foods.filter((one) => one.id !== next.id)],
            })),
        ),
      deleteOwnFood: (id) =>
        direct(
          (credential) => foodService.deleteOwnFood(credential, id),
          () =>
            update((old) => ({
              ...old,
              own_foods: old.own_foods.filter((one) => one.id !== id),
            })),
        ),
      saveMeal: (meal) =>
        direct(
          (credential) => foodService.saveMeal(credential, meal),
          (next) =>
            update((old) => ({
              ...old,
              saved_meals: [next, ...old.saved_meals.filter((one) => one.id !== next.id)],
            })),
        ),
      deleteMeal: (id) =>
        direct(
          (credential) => foodService.deleteMeal(credential, id),
          () =>
            update((old) => ({
              ...old,
              saved_meals: old.saved_meals.filter((one) => one.id !== id),
            })),
        ),
      justAdded,
      shown: () => setJustAdded(none),
    }),
    // `failure` is made new on every render; its error decides.
    [
      direct,
      entries,
      justAdded,
      off,
      offline,
      overview,
      phoneFull,
      put,
      query.error,
      query.fetchStatus,
      query.isPending,
      refresh,
      today,
      tryAgain,
      update,
      waiting,
      zone,
    ],
  );
  return <FoodState.Provider value={value}>{children}</FoodState.Provider>;
}
