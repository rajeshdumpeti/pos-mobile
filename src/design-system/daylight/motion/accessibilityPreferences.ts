import { AccessibilityInfo } from 'react-native';

type Listener = () => void;

/**
 * A tiny store for one accessibility setting. It reads the OS value once at import and follows
 * changes, so a component that mounts later gets the right answer on its first render instead
 * of animating for a frame and then correcting itself.
 */
function createPreference(
  initial: boolean,
  read: (() => Promise<boolean>) | undefined,
  eventName: 'reduceMotionChanged' | 'reduceTransparencyChanged',
) {
  let value = initial;
  const listeners = new Set<Listener>();
  const set = (next: boolean) => {
    if (next === value) return;
    value = next;
    listeners.forEach((listener) => listener());
  };
  try {
    void Promise.resolve(read?.())
      .then((next) => {
        if (typeof next === 'boolean') set(next);
      })
      .catch(() => undefined);
    AccessibilityInfo.addEventListener?.(eventName, set);
  } catch {
    // Keep the safe default when the platform cannot answer.
  }
  return {
    get: () => value,
    set,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Defaults to "reduced" until the OS answers, so nothing moves by mistake. */
export const reduceMotionPreference = createPreference(
  true,
  AccessibilityInfo.isReduceMotionEnabled?.bind(AccessibilityInfo),
  'reduceMotionChanged',
);

/** Defaults to "not reduced"; the glass bar swaps to solid as soon as the OS says otherwise. */
export const reduceTransparencyPreference = createPreference(
  false,
  AccessibilityInfo.isReduceTransparencyEnabled?.bind(AccessibilityInfo),
  'reduceTransparencyChanged',
);
