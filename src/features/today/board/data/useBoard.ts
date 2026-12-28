import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { planningKeys, usePlanning } from '../../PlanningProvider';
import { localDate } from '../../time';
import { planningQueryPolicy, useToday } from '../../useToday';

/** Under Today's own key, so everything that refreshes Today refreshes the board too. */
export const boardKey = (account: string, zone: string) =>
  [...planningKeys.today(account, zone), 'board'] as const;

/**
 * Today's tasks, the last 7 days and what is still open from before, as the server last confirmed
 * them. It keeps `useToday` running, because the floating buttons, voice and the flags read it.
 */
export function useBoard() {
  const planning = usePlanning();
  const { timezone, connectivity, refresh: refreshToday } = useToday();
  const offline = connectivity === 'offline';
  const now = useNow();
  const zone = timezone ?? 'unresolved';
  const query = useQuery({
    ...planningQueryPolicy,
    queryKey: boardKey(planning.account, zone),
    enabled: Boolean(timezone) && !offline,
    queryFn: ({ signal }) => planning.service.board(planning.credential(), zone, signal),
  });
  const recover = useRef(planning.recover);
  recover.current = planning.recover;
  useEffect(() => {
    if (query.error) void recover.current(query.error);
  }, [query.error]);

  const refetch = useRef(query.refetch);
  refetch.current = query.refetch;
  const active = Boolean(timezone) && !offline;
  const canRead = useRef(active);
  canRead.current = active;
  // Coming back to POS, a new day, or signal again: ask what is true now.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && canRead.current) void refetch.current();
    });
    return () => subscription.remove();
  }, []);
  const day = timezone ? localDate(now, timezone) : undefined;
  const seen = useRef(day);
  useEffect(() => {
    if (seen.current !== day && canRead.current) void refetch.current();
    seen.current = day;
  }, [day]);
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) void refetch.current();
    wasOffline.current = offline;
  }, [offline]);

  return {
    board: query.data,
    timezone,
    offline,
    now,
    error: query.error ?? undefined,
    /** The day on screen is over, and the new one has not arrived yet. */
    oldDay: Boolean(query.data && day && query.data.local_date !== day),
    refresh: async () => {
      await Promise.all([refreshToday(), canRead.current ? refetch.current() : undefined]);
    },
  };
}

/** The clock of the screen. The coach depends on the time, so it moves on by itself. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(() => {
      if (AppState.currentState !== 'background') tick();
    }, 30_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return now;
}
