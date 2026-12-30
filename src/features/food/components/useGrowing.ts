import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/design-system/daylight';

type Values = Readonly<Record<string, number>>;
const GROWS_MS = 650;

/** Numbers that move to their new value. With reduced motion, and the first time, they are just there. */
export function useGrowing(target: Values): Values {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  const signature = JSON.stringify(target);
  useEffect(() => {
    const from = now.current;
    const put = (values: Values) => {
      now.current = values;
      setShown(values);
    };
    if (from === target) return;
    const moves = Object.keys(target).some((key) => (from[key] ?? 0) !== target[key]);
    if (reduced || !moves) return put(target);
    const start = Date.now();
    let frame = 0;
    const step = () => {
      const part = Math.min(1, (Date.now() - start) / GROWS_MS);
      const eased = 1 - (1 - part) ** 3;
      put(
        part === 1
          ? target
          : Object.fromEntries(
              Object.entries(target).map(([key, to]) => {
                const old = from[key] ?? 0;
                return [key, old + (to - old) * eased];
              }),
            ),
      );
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // The values decide, not the object.
  }, [reduced, signature]);
  return shown;
}
