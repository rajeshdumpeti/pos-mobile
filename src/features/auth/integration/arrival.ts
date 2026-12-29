import { useEffect, useSyncExternalStore } from 'react';

export type Arrival = {
  /** The first time in this account. */
  fresh: boolean;
  name?: string;
};
const STAYS_MS = 1_700;

/** The short moment after signing in. Above the app, because the pages change below it. */
let current: Arrival | undefined;
const listeners = new Set<() => void>();
const put = (next?: Arrival) => {
  current = next;
  [...listeners].forEach((listener) => listener());
};
export const arrival = { start: (next: Arrival) => put(next), end: () => put() };

export function useArrival(): Arrival | undefined {
  const shown = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => current,
  );
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(arrival.end, STAYS_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  return shown;
}
