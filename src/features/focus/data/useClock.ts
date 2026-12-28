import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The time now. While `on`, it moves on once a second, exactly when a countdown to `align` changes,
 * so no second is shown twice. It is right again at once when POS comes back.
 */
export function useClock(on: boolean, align = 0, everyMs = 1_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return setNow(Date.now());
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      clearTimeout(timer);
      const rest = (((align - Date.now()) % everyMs) + everyMs) % everyMs;
      timer = setTimeout(tick, (rest || everyMs) + 4);
    };
    tick();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [align, everyMs, on]);
  return now;
}
