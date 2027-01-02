import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSession } from '@/features/auth/session';
import { usePlanning } from '@/features/today/PlanningProvider';
import { spokenChoice } from './choice';
import { canSpeak, speak, stopSpeaking } from './native';
import { hi, wellDone } from './words';

/**
 * The coach out loud: only after something big, only when the person said yes, and never the only
 * way to know something. The words come from the features; nothing is stored, sent or logged.
 */
export function useSpokenCoach() {
  const { account } = usePlanning();
  const session = useSession();
  const [available] = useState(canSpeak);
  const { on, ready } = useSyncExternalStore(spokenChoice.subscribe, () =>
    spokenChoice.get(account),
  );
  useEffect(() => void spokenChoice.load(account), [account]);
  const name = session.status === 'signedIn' ? session.account.displayName : undefined;
  const isOn = available && on === true;
  const say = useCallback(
    async (words: string) => {
      if (!isOn) return;
      // VoiceOver reads the page already. Two voices at once help nobody.
      if (await AccessibilityInfo.isScreenReaderEnabled().catch(() => false)) return;
      await speak(words);
    },
    [isOn],
  );
  /** "Well done, Sam." and then these words. */
  const praise = useCallback((words: string) => say(`${wellDone(name)} ${words}`), [name, say]);
  const hello = useCallback((words: string) => say(`${hi(name)} ${words}`), [name, say]);
  const change = useCallback(
    (next: boolean) => {
      if (!next) void stopSpeaking();
      void spokenChoice.change(account, next);
    },
    [account],
  );
  return { available, ready, on: isOn, asked: on !== undefined, praise, hello, change };
}
