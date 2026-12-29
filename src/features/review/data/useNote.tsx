import { useCallback, useRef, useState } from 'react';
import { Toast, type DaylightIconName } from '@/design-system/daylight';
import type { Outcome } from './useReviewActions';

type Note = {
  id: number;
  text: string;
  icon: DaylightIconName;
  action?: { label: string; run: () => void };
};
const NOTE_MS = 6_000;

/** One short message at the bottom, with at most one action. */
export function useNote() {
  const [note, setNote] = useState<Note>();
  const count = useRef(0);
  const say = useCallback((text: string, undo?: () => void) => {
    count.current += 1;
    setNote({
      id: count.current,
      text,
      icon: 'check',
      action: undo && { label: 'Undo', run: undo },
    });
  }, []);
  const warn = useCallback((text: string, again?: () => void) => {
    count.current += 1;
    setNote({
      id: count.current,
      text,
      icon: 'alert',
      action: again && { label: 'Try again', run: again },
    });
  }, []);
  /** Says how a save ended. `after` only when it really is saved. */
  const report = useCallback(
    (outcome: Outcome, after?: () => void) => {
      if (!outcome) return;
      if (outcome.ok) after?.();
      else warn(outcome.message);
    },
    [warn],
  );
  const toast = (bottom: number) =>
    note ? (
      <Toast
        key={note.id}
        visible
        message={note.text}
        icon={note.icon}
        actionLabel={note.action?.label}
        onAction={() => {
          setNote(undefined);
          note.action?.run();
        }}
        onDismiss={() => setNote((one) => (one?.id === note.id ? undefined : one))}
        duration={NOTE_MS}
        bottom={bottom}
      />
    ) : null;
  return { say, warn, report, toast, clear: () => setNote(undefined) };
}
