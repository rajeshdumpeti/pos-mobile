import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { PlanDraft, SessionDraft } from './logic/draft';

type Value = {
  draft?: PlanDraft;
  /** Something was changed since the draft was opened. */
  changed: boolean;
  begin: (draft: PlanDraft) => void;
  update: (change: (draft: PlanDraft) => PlanDraft) => void;
  updateSession: (key: string, change: (session: SessionDraft) => SessionDraft) => void;
  /** Something was just removed, and can come back with one tap. */
  removed?: { id: number; text: string; before: PlanDraft };
  remove: (text: string, change: (draft: PlanDraft) => PlanDraft) => void;
  undo: () => void;
  forgetRemoved: () => void;
};
type State = Pick<Value, 'draft' | 'changed' | 'removed'>;
const Context = createContext<Value | undefined>(undefined);

/** The plan being made or changed, shared by its screens. In memory only, saved by one button. */
export function PlanDraftProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ changed: false });
  const value = useMemo<Value>(() => {
    const update: Value['update'] = (change) =>
      setState((old) => (old.draft ? { ...old, draft: change(old.draft), changed: true } : old));
    return {
      ...state,
      begin: (draft) => setState({ draft, changed: false }),
      update,
      updateSession: (key, change) =>
        update((draft) => ({
          ...draft,
          sessions: draft.sessions.map((session) =>
            session.key === key ? change(session) : session,
          ),
        })),
      remove: (text, change) =>
        setState((old) =>
          old.draft
            ? {
                draft: change(old.draft),
                changed: true,
                removed: { id: (old.removed?.id ?? 0) + 1, text, before: old.draft },
              }
            : old,
        ),
      undo: () =>
        setState((old) => (old.removed ? { draft: old.removed.before, changed: true } : old)),
      forgetRemoved: () => setState(({ draft, changed }) => ({ draft, changed })),
    };
  }, [state]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePlanDraft() {
  const value = useContext(Context);
  if (!value) throw new Error('The plan draft is unavailable.');
  return value;
}
