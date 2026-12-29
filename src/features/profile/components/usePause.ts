import { useEffect, useState } from 'react';

/** After too many tries the button rests until the time is over. */
export function usePause() {
  const [until, setUntil] = useState(0);
  const [, tick] = useState(0);
  const paused = until > Date.now();
  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = setTimeout(() => tick((count) => count + 1), until - Date.now() + 50);
    return () => clearTimeout(timer);
  }, [until]);
  return { paused, pauseUntil: (time?: number) => time && setUntil(time) };
}
