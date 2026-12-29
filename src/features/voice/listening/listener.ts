import type { VoiceNative } from '../availability';
import { VOICE_LIMITS } from '../session/controller';

/**
 * Listens once and hands the words to someone else. The task sheet has its own session; this one is
 * for modules that understand their own words, like Workout. The same rules: on the phone only, 30
 * seconds at most, a pause to think never ends it, and the words are never stored, logged or sent.
 */
export type ListenPhase = 'idle' | 'consent' | 'starting' | 'listening' | 'denied' | 'failed';
export type ListenState = {
  phase: ListenPhase;
  /** Live words, for the screen only. */
  words: string;
  /** Epoch ms when listening began. */
  started: number | null;
};
const quiet: ListenState = { phase: 'idle', words: '', started: null };

export type ListenerDeps = {
  native: VoiceNative;
  consentSeen: () => boolean;
  markConsentSeen: () => void;
  refreshAvailability?: () => void;
  haptic?: (kind: 'start' | 'stop') => void;
  announce?: (message: string) => void;
  beforeListening?: () => Promise<void>;
  now?: () => number;
};
export type ListenOptions = {
  /** Gets everything that was said, once. Empty when nothing was understood. */
  onHeard: (words: string) => void;
  /** Names the phone should listen for. They stay on the phone. */
  hints?: string[];
};

export function createListener(deps: ListenerDeps) {
  const now = deps.now ?? (() => Date.now());
  let state = quiet;
  const listeners = new Set<() => void>();
  let subscriptions: { remove(): void }[] = [];
  /** Every start has a number. An answer that belongs to an older one is ignored. */
  let turn = 0;
  let options: ListenOptions | undefined;

  const put = (next: ListenState) => {
    state = next;
    for (const listener of [...listeners]) listener();
  };
  const letGo = () => {
    for (const one of subscriptions.splice(0)) one.remove();
  };
  const fail = (phase: 'denied' | 'failed') => {
    letGo();
    put({ ...quiet, phase });
  };

  async function begin() {
    const mine = (turn += 1);
    const alive = () => mine === turn;
    put({ ...quiet, phase: 'starting' });
    const permissions = await deps.native.requestPermissions().catch(() => undefined);
    if (!alive()) return;
    if (permissions?.microphone !== 'granted' || permissions.speech !== 'granted') {
      deps.refreshAvailability?.();
      return fail('denied');
    }
    await deps.beforeListening?.().catch(() => undefined);
    if (!alive()) return;
    let last: string | null = null;
    let wake: (() => void) | undefined;
    const end = async (reason: string) => {
      if (reason === 'cancelled') return cancel();
      if (['interrupted', 'backgrounded', 'error'].includes(reason)) return fail('failed');
      deps.haptic?.('stop');
      // Done, or 30 seconds: the last words may arrive a moment later.
      if (last === null)
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, VOICE_LIMITS.finalWaitMs);
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      if (!alive()) return;
      const words = last ?? state.words;
      const { onHeard } = options!;
      cancel(false);
      onHeard(words.trim());
    };
    const { native } = deps;
    subscriptions = [
      native.onStateChange((event) => {
        if (!alive() || event.state !== 'listening' || state.phase !== 'starting') return;
        put({ phase: 'listening', words: '', started: now() });
        deps.haptic?.('start');
        deps.announce?.('Listening');
      }),
      native.onPartial((event) => {
        if (alive() && state.phase === 'listening') put({ ...state, words: event.text });
      }),
      native.onFinal((event) => {
        if (!alive()) return;
        last = event.text;
        wake?.();
      }),
      native.onEnd((event) => {
        if (alive()) void end(event.reason);
      }),
    ];
    try {
      await native.start({
        locale: 'en-US',
        maxDurationMs: VOICE_LIMITS.maxDurationMs,
        silenceTimeoutMs: VOICE_LIMITS.silenceTimeoutMs,
        ...(options?.hints?.length && { contextualStrings: options.hints }),
      });
    } catch {
      if (alive()) fail('failed');
    }
  }

  /** Forgets everything. With `stop` the microphone is closed too. */
  function cancel(stop = true) {
    const active = state.phase === 'starting' || state.phase === 'listening';
    turn += 1;
    letGo();
    if (stop && active) void Promise.resolve(deps.native.cancel()).catch(() => undefined);
    if (state !== quiet) put(quiet);
  }

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    start(next: ListenOptions) {
      if (state.phase === 'starting' || state.phase === 'listening') return;
      options = next;
      if (deps.consentSeen()) void begin();
      else put({ ...quiet, phase: 'consent' });
    },
    /** After the explanation, which is shown once on this phone. */
    agree() {
      if (state.phase !== 'consent') return;
      deps.markConsentSeen();
      void begin();
    },
    /** Done speaking. */
    stop() {
      if (state.phase === 'listening')
        void Promise.resolve(deps.native.stop()).catch(() => undefined);
    },
    cancel: () => cancel(),
  };
}
export type Listener = ReturnType<typeof createListener>;
