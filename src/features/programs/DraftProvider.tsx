import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { HabitDraft, ProgramDraft } from './logic/draft';

type Value = {
  draft?: ProgramDraft;
  /** Something was changed since the draft was opened. */
  changed: boolean;
  begin: (draft: ProgramDraft) => void;
  update: (patch: Partial<ProgramDraft>) => void;
  saveHabit: (habit: HabitDraft) => void;
  removeHabit: (key: string) => void;
  discard: () => void;
  /** The same key for the same content, so a retry never makes a second program. */
  creationKey: (body: unknown) => string;
};
const Context = createContext<Value | undefined>(undefined);

/** One form draft, shared by the program form and the habit screen. In memory only. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ draft?: ProgramDraft; changed: boolean }>({
    changed: false,
  });
  const attempt = useRef<{ content: string; key: string } | undefined>(undefined);
  const value = useMemo<Value>(() => {
    const change = (next: (draft: ProgramDraft) => ProgramDraft) =>
      setState((old) => (old.draft ? { draft: next(old.draft), changed: true } : old));
    return {
      ...state,
      begin: (draft) => {
        attempt.current = undefined;
        setState({ draft, changed: false });
      },
      update: (patch) => change((draft) => ({ ...draft, ...patch })),
      saveHabit: (habit) =>
        change((draft) => ({
          ...draft,
          habits: draft.habits.some((item) => item.key === habit.key)
            ? draft.habits.map((item) => (item.key === habit.key ? habit : item))
            : [...draft.habits, habit],
        })),
      removeHabit: (key) =>
        change((draft) => ({
          ...draft,
          habits: draft.habits.filter((item) => item.key !== key),
        })),
      discard: () => setState({ changed: false }),
      creationKey: (body) => {
        const content = JSON.stringify(body);
        if (attempt.current?.content !== content)
          attempt.current = {
            content,
            key: `program-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`,
          };
        return attempt.current.key;
      },
    };
  }, [state]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useDraft() {
  const value = useContext(Context);
  if (!value) throw new Error('The program draft is unavailable.');
  return value;
}
