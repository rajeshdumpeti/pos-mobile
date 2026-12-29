import { useSyncExternalStore } from 'react';
import { Toast } from '@/design-system/daylight';

/** What just happened on a page that is already closed, with the way back. */
type Afterwards = { id: number; text: string; undo: () => void };

let latest: Afterwards | undefined;
let count = 0;
const listeners = new Set<() => void>();
const put = (next: Afterwards | undefined) => {
  latest = next;
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

/** Said on the tab the person comes back to. In memory only, for a few seconds. */
export const sayAfterwards = (text: string, undo: () => void) => {
  count += 1;
  put({ id: count, text, undo });
};
/** Signing out forgets it. */
export const forgetAfterwards = () => put(undefined);

export function AfterwardsToast({ bottom }: { bottom: number }) {
  const said = useSyncExternalStore(
    subscribe,
    () => latest,
    () => latest,
  );
  return said ? (
    <Toast
      key={said.id}
      visible
      message={said.text}
      icon="check"
      actionLabel="Undo"
      onAction={() => {
        put(undefined);
        said.undo();
      }}
      onDismiss={() => {
        if (latest?.id === said.id) put(undefined);
      }}
      duration={6000}
      bottom={bottom}
    />
  ) : null;
}
