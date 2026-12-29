import { useSyncExternalStore } from 'react';
import type { Tile } from '../logic/tiles';

/**
 * The goodbye after an account was deleted. It lives above the signed-in app, because the session
 * ends at the same moment. In memory only.
 */
let tiles: readonly Tile[] | undefined;
const listeners = new Set<() => void>();
const put = (next: readonly Tile[] | undefined) => {
  tiles = next;
  for (const listener of [...listeners]) listener();
};
export const farewell = {
  start: (gone: readonly Tile[]) => put(gone),
  end: () => put(undefined),
};
export const useFarewell = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => tiles,
  );
