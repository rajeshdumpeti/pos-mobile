import type { Waiting } from '../data/phoneStore';
import type { FoodEntry } from '../types';

/** What the person sees: the server's food, with everything that was done on this phone since. */
export function withWaiting(saved: readonly FoodEntry[], waiting: Waiting): FoodEntry[] {
  const changed = new Map(waiting.entries.map(({ entry }) => [entry.id, entry]));
  const gone = new Set(waiting.deleted);
  return [
    ...saved.flatMap((entry) => {
      if (gone.has(entry.id)) return [];
      const newer = changed.get(entry.id);
      changed.delete(entry.id);
      return [newer ?? entry];
    }),
    ...changed.values(),
  ];
}

export function addToWaiting(
  waiting: Waiting,
  entries: readonly FoodEntry[],
  isNew: boolean,
): Waiting {
  const ids = new Set(entries.map((entry) => entry.id));
  // Food that never arrived stays new, also when it is changed again.
  const stillNew = new Set(waiting.entries.filter((one) => one.isNew).map((one) => one.entry.id));
  return {
    entries: [
      ...waiting.entries.filter((one) => !ids.has(one.entry.id)),
      ...entries.map((entry) => ({ entry, isNew: isNew || stillNew.has(entry.id) })),
    ],
    deleted: waiting.deleted.filter((id) => !ids.has(id)),
  };
}

export const deleteInWaiting = (waiting: Waiting, id: string): Waiting => ({
  entries: waiting.entries.filter((one) => one.entry.id !== id),
  // The server may have it even if no answer arrived, so it is always told.
  deleted: [...waiting.deleted.filter((one) => one !== id), id],
});
