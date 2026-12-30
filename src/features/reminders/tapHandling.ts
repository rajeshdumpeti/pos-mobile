import { parseReminderTap, type ReminderTarget } from '@/lib/reminders';
import type { SessionState } from '@/features/auth/session/sessionState';
import type { ReminderTapResponse, TapSource } from '@/services/reminders';

export type TapRoute =
  | { pathname: '/(app)/plan-item'; params: { id: string } }
  | { pathname: '/(app)/(tabs)/plan'; params: { selectedDate: string; jump: string } }
  | { pathname: '/(app)/programs/home' }
  | { pathname: '/(app)/focus' }
  | { pathname: '/(app)/workout/training' }
  | { pathname: '/(app)/food' }
  | { pathname: '/(app)/(tabs)' };

export function targetToRoute(target: ReminderTarget, today: string, nonce: string): TapRoute {
  if (target.screen === 'program') return { pathname: '/(app)/programs/home' };
  if (target.screen === 'focus') return { pathname: '/(app)/focus' };
  if (target.screen === 'training') return { pathname: '/(app)/workout/training' };
  if (target.screen === 'food') return { pathname: '/(app)/food' };
  if (target.screen === 'today') return { pathname: '/(app)/(tabs)' };
  return target.screen === 'plan_item'
    ? { pathname: '/(app)/plan-item', params: { id: target.itemId } }
    : { pathname: '/(app)/(tabs)/plan', params: { selectedDate: today, jump: nonce } };
}

export type TapDeps = {
  source: TapSource;
  getSession: () => SessionState;
  /** The navigator exists and can be told where to go. */
  navigationReady: () => boolean;
  navigate: (route: TapRoute) => void;
  /** The phone's local date today, YYYY-MM-DD. */
  today: () => string;
};

/**
 * One tap, handled once. The tap is held until the session is restored, signed in and onboarded and
 * the navigator is ready; then it navigates once and clears the response. Signed out: dropped.
 */
export function createTapHandler(deps: TapDeps) {
  let held: ReminderTapResponse | undefined;
  let lastKey: string | undefined;
  let stop: (() => void) | undefined;
  let stopped = false;

  function receive(tap: ReminderTapResponse) {
    if (tap.key === lastKey) return;
    held = tap;
    process();
  }

  function process() {
    if (!held) return;
    const session = deps.getSession();
    if (session.status === 'signedOut') {
      held = undefined;
      void deps.source.clear();
      return;
    }
    if (session.status !== 'signedIn' || session.account.onboardingRequired) return;
    if (!deps.navigationReady()) return;
    const tap = held;
    held = undefined;
    lastKey = tap.key;
    void deps.source.clear();
    const target = parseReminderTap(tap, session.account.accountId);
    if (target) deps.navigate(targetToRoute(target, deps.today(), tap.key));
  }

  return {
    /** Starts listening, including for the tap that launched the app. */
    async start(): Promise<void> {
      stopped = false;
      const unsubscribe = await deps.source.subscribe(receive);
      if (stopped) {
        unsubscribe();
        return;
      }
      stop = unsubscribe;
      const initial = await deps.source.initial();
      if (initial && !stopped) receive(initial);
    },
    stop(): void {
      stopped = true;
      stop?.();
      stop = undefined;
    },
    /** Call when the session or the navigator changes. */
    process,
  };
}
