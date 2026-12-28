import { useEffect, useRef } from 'react';

/** iOS cannot open a page while a sheet is still leaving. */
const SHEET_LEAVES_MS = 450;

/** Goes on once the sheet is gone. Leaving the screen first cancels it. */
export function useAfterSheet() {
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  return (go: () => void) => {
    clearTimeout(wait.current);
    wait.current = setTimeout(go, SHEET_LEAVES_MS);
  };
}
