import { useCallback, useEffect, useRef, useState } from 'react';
import type { DropPose } from '../components/DropCharacter';
import { GLASS_COUNT, GLASS_NUMBERS, type Glasses } from '../types';
import { POUR_MS } from './timing';

export type Act = { glass: number; kind: 'pour' | 'empty' };
export type Show = {
  /** What the glasses look like now. It follows the taps, one pour at a time. */
  shown: Glasses;
  pose: DropPose;
  /** The glass the drop is beside. */
  beside: number;
  lifted: boolean;
  pouring?: number;
  quick: boolean;
};

const nextEmpty = (glasses: Glasses) => GLASS_NUMBERS.find((glass) => !glasses.has(glass));
const settled = (glasses: Glasses, awake: boolean, beside = 1): Show => ({
  shown: glasses,
  pose: awake || glasses.size > 0 ? 'idle' : 'asleep',
  beside: nextEmpty(glasses) ?? beside,
  lifted: false,
  quick: false,
});

/**
 * Plays the taps as a little show: fly to the glass, pour, smile. Taps wait in line and play
 * faster while more are waiting. The count is saved by the caller at the tap, not here, so closing
 * POS in the middle of a pour loses nothing.
 */
export function useDropShow({
  glasses,
  reduced,
  onDone,
}: {
  glasses: Glasses;
  reduced: boolean;
  /** One act finished pouring or emptying. `count` is how many glasses look full now. */
  onDone: (act: Act, count: number) => void;
}) {
  const [show, setShow] = useState<Show>(() => settled(glasses, false));
  const seen = useRef(show.shown);
  seen.current = show.shown;
  const line = useRef<Act[]>([]);
  const run = useRef(0);
  const playing = useRef(false);
  const awake = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ glasses, reduced, onDone });
  latest.current = { glasses, reduced, onDone };

  const start = useCallback(async () => {
    playing.current = true;
    const mine = run.current;
    const live = () => run.current === mine;
    const patch = (next: Partial<Show>) => setShow((old) => ({ ...old, ...next }));
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer.current = setTimeout(resolve, ms);
      });
    let shown = seen.current;
    while (live() && line.current.length > 0) {
      const act = line.current.shift()!;
      const quick = line.current.length > 0;
      const still = latest.current.reduced;
      if (!awake.current) {
        awake.current = true;
        if (shown.size === 0 && !still) {
          patch({ pose: 'happy' });
          await wait(POUR_MS.wake);
          if (!live()) return;
        }
      }
      const next = new Set(shown);
      if (act.kind === 'pour') {
        next.add(act.glass);
        patch({ beside: act.glass, lifted: true, pose: 'idle', quick });
        if (!still) await wait(quick ? POUR_MS.flyQuick : POUR_MS.fly);
        if (!live()) return;
        patch({ pose: 'pouring', pouring: act.glass });
        if (!still) await wait(POUR_MS.tilt);
        if (!live()) return;
        shown = next;
        patch({ shown });
        await wait(still ? 60 : quick ? POUR_MS.fillQuick : POUR_MS.fill);
        if (!live()) return;
        latest.current.onDone(act, shown.size);
        const all = shown.size === GLASS_COUNT;
        patch({ pose: all ? 'dancing' : quick ? 'idle' : 'happy', pouring: undefined });
        // After the last glass the drop celebrates, unless more taps are waiting.
        if (all) await wait(quick ? POUR_MS.smile : POUR_MS.dance);
        else if (!quick) await wait(POUR_MS.smile);
      } else {
        next.delete(act.glass);
        shown = next;
        patch({ beside: act.glass, lifted: false, pose: 'surprised', pouring: undefined, shown });
        latest.current.onDone(act, shown.size);
        await wait(quick ? POUR_MS.surpriseQuick : POUR_MS.surprise);
      }
      if (!live()) return;
    }
    playing.current = false;
    // Ends on what was really asked for, whatever happened on the way.
    setShow((old) => settled(latest.current.glasses, true, old.beside));
  }, []);

  const play = useCallback(
    (act: Act) => {
      line.current.push(act);
      if (!playing.current) void start();
    },
    [start],
  );

  const stop = useCallback(() => {
    run.current += 1;
    playing.current = false;
    line.current = [];
    if (timer.current) clearTimeout(timer.current);
  }, []);
  /** Drops the rest of the show, for example when a save failed. */
  const reset = useCallback(
    (to: Glasses) => {
      stop();
      setShow((old) => settled(to, awake.current, old.beside));
    },
    [stop],
  );

  // A new day, or a change from another phone, while nothing is playing.
  const key = [...glasses].sort().join();
  useEffect(() => {
    if (!playing.current)
      setShow((old) => settled(latest.current.glasses, awake.current, old.beside));
  }, [key]);
  useEffect(() => stop, [stop]);
  return { show, play, reset };
}
