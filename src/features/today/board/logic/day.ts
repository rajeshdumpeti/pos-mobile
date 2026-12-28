import type { PlanItem } from '../../types';

export const MINUTE = 60_000;
/** A task with a time asks for attention this long before it starts. */
export const EARLY_MINUTES = 10;
/** A task with no end is treated as "now" for this long. */
const OPEN_ENDED_MINUTES = 60;

export type Moment =
  /** It has a time that is still ahead. */
  | 'ahead'
  /** It is about to start or going on. */
  | 'now'
  /** Its time has passed. */
  | 'passed'
  | 'anytime';

export function momentOf(item: PlanItem, now: number): Moment {
  if (!item.scheduled_start_at) return 'anytime';
  const start = Date.parse(item.scheduled_start_at);
  if (now < start - EARLY_MINUTES * MINUTE) return 'ahead';
  const end = item.scheduled_end_at
    ? Date.parse(item.scheduled_end_at)
    : start + OPEN_ENDED_MINUTES * MINUTE;
  return now < end ? 'now' : 'passed';
}

const startOf = (item: PlanItem) =>
  item.scheduled_start_at ? Date.parse(item.scheduled_start_at) : Infinity;
const byStart = (a: PlanItem, b: PlanItem) =>
  startOf(a) - startOf(b) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);

/** Open tasks: the ones with a time in order, then the rest, a priority before the others. */
export function openInOrder(items: readonly PlanItem[]): PlanItem[] {
  return items
    .filter((item) => !item.completed_at)
    .sort((a, b) => {
      const timed = Number(!a.scheduled_start_at) - Number(!b.scheduled_start_at);
      if (timed) return timed;
      if (!a.scheduled_start_at)
        return Number(b.is_priority) - Number(a.is_priority) || byStart(a, b);
      return byStart(a, b);
    });
}
/** Finished tasks, the newest first. */
export const doneInOrder = (items: readonly PlanItem[]) =>
  items
    .filter((item) => item.completed_at)
    .sort((a, b) => Date.parse(b.completed_at!) - Date.parse(a.completed_at!));

/** The next task that still has its time ahead. */
export const nextAhead = (items: readonly PlanItem[], now: number) =>
  openInOrder(items).find((item) => momentOf(item, now) === 'ahead');
