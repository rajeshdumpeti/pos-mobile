import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { daylightHaptics } from '@/design-system/daylight';
import { defaultVoiceNative, type VoiceNative } from '@/features/voice/availability';
import { voiceExplainerStorage } from '@/features/voice/explainerStorage';

export type SpeechPhase =
  'idle' | 'consent' | 'starting' | 'listening' | 'heard' | 'denied' | 'failed';

export const MAX_SPEECH_MS = 30_000;
/** The same as the limit, so a pause to think never ends listening: only Done or the limit does. */
export const SPEECH_SILENCE_MS = MAX_SPEECH_MS;
const FINAL_WAIT_MS = 600;

/**
 * One spoken check-in, on the phone only, through the same recogniser as adding a task. The words
 * live in this hook and go when the screen closes: never stored, logged or sent.
 */
export function useDaySpeech(native: VoiceNative = defaultVoiceNative) {
  const [phase, setPhase] = useState<SpeechPhase>('idle');
  const [words, setWords] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const session = useRef(0);
  const subscriptions = useRef<{ remove(): void }[]>([]);

  const release = useCallback(() => {
    for (const subscription of subscriptions.current.splice(0)) subscription.remove();
  }, []);

  const listen = useCallback(async () => {
    const id = ++session.current;
    const live = () => session.current === id;
    release();
    setWords('');
    setStartedAt(null);
    setPhase('starting');
    const permissions = await native.requestPermissions().catch(() => undefined);
    if (!live()) return;
    if (permissions?.microphone !== 'granted' || permissions.speech !== 'granted') {
      setPhase('denied');
      return;
    }
    let final: string | null = null;
    let partial = '';
    const finish = (text: string) => {
      if (!live()) return;
      release();
      setWords(text.trim());
      setPhase(text.trim() ? 'heard' : 'failed');
    };
    subscriptions.current = [
      native.onStateChange((event) => {
        if (!live() || event.state !== 'listening') return;
        setStartedAt(Date.now());
        setPhase('listening');
        daylightHaptics.voiceStart();
        AccessibilityInfo.announceForAccessibility('Listening');
      }),
      native.onPartial((event) => {
        partial = event.text;
        if (live()) setWords(event.text);
      }),
      native.onFinal((event) => {
        final = event.text;
      }),
      native.onEnd((event) => {
        if (!live()) return;
        daylightHaptics.voiceStop();
        if (['stopped', 'silence', 'max_duration'].includes(event.reason)) {
          if (final !== null) finish(final);
          else setTimeout(() => finish(final ?? partial), FINAL_WAIT_MS);
        } else {
          release();
          setPhase('failed');
        }
      }),
    ];
    try {
      await native.start({
        locale: 'en-US',
        maxDurationMs: MAX_SPEECH_MS,
        silenceTimeoutMs: SPEECH_SILENCE_MS,
      });
    } catch {
      release();
      if (live()) setPhase('failed');
    }
  }, [native, release]);

  /** Explains on-device speech once, then listens. */
  const begin = useCallback(async () => {
    const id = ++session.current;
    const seen = await voiceExplainerStorage.read().catch(() => false);
    if (session.current !== id) return;
    if (seen) await listen();
    else setPhase('consent');
  }, [listen]);

  const accept = useCallback(() => {
    void voiceExplainerStorage.write().catch(() => undefined);
    void listen();
  }, [listen]);

  const stop = useCallback(() => void native.stop().catch(() => undefined), [native]);

  const reset = useCallback(() => {
    session.current += 1;
    release();
    void native.cancel().catch(() => undefined);
    setWords('');
    setPhase('idle');
  }, [native, release]);

  useEffect(
    () => () => {
      session.current += 1;
      release();
      void native.cancel().catch(() => undefined);
    },
    [native, release],
  );

  return { phase, words, startedAt, begin, accept, stop, reset };
}
