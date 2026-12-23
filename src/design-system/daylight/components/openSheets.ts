import { useEffect, useSyncExternalStore } from 'react';

/**
 * A neutral count of bottom sheets that are open right now. Sheets register themselves; anything
 * that must wait for the screen to be clear (for example a contextual permission prompt) reads it.
 * Knows nothing about features.
 */
let count = 0;
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useRegisterOpenSheet(visible: boolean): void {
  useEffect(() => {
    if (!visible) return;
    count += 1;
    publish();
    return () => {
      count -= 1;
      publish();
    };
  }, [visible]);
}

export const getOpenSheetCount = () => count;

export function useOpenSheetCount(): number {
  return useSyncExternalStore(subscribe, getOpenSheetCount, getOpenSheetCount);
}
