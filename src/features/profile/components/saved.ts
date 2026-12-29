import { useCallback, useRef } from 'react';

/** One message a page leaves for the page below it, for example "Password changed". */
type Saved = 'password';
let waiting: Saved | undefined;
export const leaveSaved = (what: Saved) => {
  waiting = what;
};
/** Give the result to `onShown` of the page that should say it. It is said once. */
export function useSaved(what: Saved, say: () => void) {
  const latest = useRef(say);
  latest.current = say;
  return useCallback(() => {
    if (waiting !== what) return;
    waiting = undefined;
    latest.current();
  }, [what]);
}
