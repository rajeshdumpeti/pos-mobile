import {
  DEFAULT_TASK_MINUTES,
  MINUTE_MS,
  QUARTER_MINUTES,
  ceilTo,
  holdOf,
  type Gap,
} from './freeTime';

export type Untimed = { id: string; title: string; priority: boolean };
export type Suggestion = { id: string; startMs: number };

/**
 * One start time for each task that fits: priorities first, then list order; each takes the
 * earliest gap with DEFAULT_TASK_MINUTES free, starting on a quarter hour. Nothing overlaps.
 * Same input, same answer: no randomness, no network.
 */
export function suggestTimes(
  tasks: readonly Untimed[],
  gaps: readonly Gap[],
): { suggestions: Suggestion[]; noRoom: string[] } {
  const order = tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => Number(b.task.priority) - Number(a.task.priority) || a.index - b.index);
  const free = gaps.map((gap) => ({ startMs: gap.startMs, endMs: gap.endMs }));
  const placed = new Map<string, number>();
  const noRoom: string[] = [];
  const need = DEFAULT_TASK_MINUTES * MINUTE_MS;
  for (const { task } of order) {
    const slot = free.find((gap) => ceilTo(gap.startMs, QUARTER_MINUTES) + need <= gap.endMs);
    if (!slot) {
      noRoom.push(task.id);
      continue;
    }
    const startMs = ceilTo(slot.startMs, QUARTER_MINUTES);
    placed.set(task.id, startMs);
    slot.startMs = startMs + need;
  }
  // Show them in the order of the list, not the order they were placed.
  const suggestions = tasks.flatMap((task) =>
    placed.has(task.id) ? [{ id: task.id, startMs: placed.get(task.id)! }] : [],
  );
  return { suggestions, noRoom: tasks.filter((t) => noRoom.includes(t.id)).map((t) => t.id) };
}

export type Held = {
  title: string;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
};

/** The title of the first task a start time would overlap, or undefined. Held time is 30 minutes when there is no end. */
export function overlapsWith(startMs: number, others: readonly Held[]): string | undefined {
  const endMs = startMs + DEFAULT_TASK_MINUTES * MINUTE_MS;
  return others
    .flatMap((other) => {
      const hold = holdOf({ ...other, completed_at: null });
      return hold ? [{ title: other.title, hold }] : [];
    })
    .sort((a, b) => a.hold.startMs - b.hold.startMs)
    .find(({ hold }) => startMs < hold.endMs && hold.startMs < endMs)?.title;
}
