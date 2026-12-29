import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { daylightHaptics } from '@/design-system/daylight';
import type { Result } from '@/features/today/board/data/useBoardActions';
import { useFocus } from '../FocusProvider';
import { Pair, Quiet, StageButton, StageField, Title, Words } from './stage';

export type Did = 'done' | 'added' | 'nothing';
const TRY_AGAIN = 'That didn’t work. Please try again.';

/** Finished minutes did not reach the server. Said at once, with a way to try again. */
export function NotSaved() {
  const { problem, save } = useFocus();
  if (!problem) return null;
  return <Quiet label={`${problem} Try again`} onPress={() => void save()} />;
}

/** The last question. It says good-bye only when the minutes really are saved. */
export function End({
  name,
  question,
  canAdd,
  onDone,
  onAdd,
  onBye,
  onLeave,
  onDrop,
}: {
  name: string;
  /** It was a task that is still open. */
  question: boolean;
  canAdd: boolean;
  onDone: () => Promise<Result>;
  onAdd: () => Promise<Result>;
  onBye: (did: Did, name?: string) => void;
  onLeave: () => void;
  onDrop: () => void;
}) {
  const { save, describe, problem } = useFocus();
  // The words were asked for here. Typing must not change the question.
  const [nameless] = useState(!name);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState('');
  const [stuck, setStuck] = useState<{ did: Did; name: string }>();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const leave = async (did: Did, called: string, change?: () => Promise<Result>) => {
    Keyboard.dismiss();
    setBusy(true);
    setTrouble('');
    const result = change ? await change() : undefined;
    if (!active.current) return;
    if (change && !result?.ok) {
      setTrouble(result?.message ?? TRY_AGAIN);
      setBusy(false);
      return;
    }
    if (did === 'done') daylightHaptics.success();
    const saved = await save();
    if (!active.current) return;
    setBusy(false);
    if (saved) onBye(did, called);
    else setStuck({ did, name: called });
  };

  if (stuck)
    return (
      <>
        <Title>Not saved yet</Title>
        <Words accessibilityLiveRegion="polite">
          {`${problem ?? 'Your minutes are not saved yet.'} They stay on this phone.`}
        </Words>
        <Pair>
          <StageButton
            main
            label="Try again"
            busy={busy}
            onPress={() => void leave(stuck.did, stuck.name)}
          />
          <StageButton label="Later" disabled={busy} onPress={onLeave} />
        </Pair>
        <Quiet label="Don’t keep these minutes" onPress={onDrop} />
      </>
    );
  if (nameless) {
    const words = text.trim().replace(/\s+/g, ' ');
    return (
      <>
        <Title>That was good</Title>
        <Words>Write down what it was, if you like.</Words>
        <StageField label="What was it?" value={text} onChangeText={setText} />
        <StageButton
          main
          label="Close"
          busy={busy}
          onPress={() => {
            if (words) describe({ what: words, itemId: null });
            void leave('nothing', words);
          }}
        />
      </>
    );
  }
  const line = trouble ? <Words accessibilityLiveRegion="polite">{trouble}</Words> : null;
  return question ? (
    <>
      <Title>{`Is “${name}” done?`}</Title>
      {line}
      <StageButton
        main
        label="Yes, it is done"
        busy={busy}
        onPress={() => void leave('done', name, onDone)}
      />
      <StageButton label="Not yet" disabled={busy} onPress={() => void leave('nothing', name)} />
    </>
  ) : (
    <>
      <Title>{name}</Title>
      {line}
      <StageButton main label="Close" busy={busy} onPress={() => void leave('nothing', name)} />
      {canAdd ? (
        <StageButton
          label="Add to My day"
          disabled={busy}
          onPress={() => void leave('added', name, onAdd)}
        />
      ) : null}
    </>
  );
}
