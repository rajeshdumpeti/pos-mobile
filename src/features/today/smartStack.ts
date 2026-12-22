import type { SectionState, TodayResource } from './types';

/**
 * Today's "smart stack": one task shows once. A priority task that Up Next already shows keeps its
 * place there (with a star) and drops out of Top Priorities. The backend still decides what is in
 * each list and how many items are hidden behind "+N more"; nothing here changes those counts.
 *
 * The only priority signal on Today is membership of `top_priorities` (an item summary has no
 * `is_priority`), so a task is starred only when the backend listed it as a top priority.
 */
export function smartStack(data: TodayResource) {
  const shownUpNext = new Set(data.up_next.items.map((entry) => entry.item.plan_item_id));
  const priorityIds = new Set(data.top_priorities.items.map((item) => item.plan_item_id));
  const priorities = data.top_priorities.items.filter(
    (item) => !shownUpNext.has(item.plan_item_id),
  );
  return {
    /** Ids the backend lists as top priorities, for the star on Up Next rows. */
    priorityIds,
    /** Top Priorities without anything Up Next already shows. */
    priorities,
  };
}

/**
 * A section with no items is hidden. A section that carries a state message (error, partial,
 * stale, unavailable, no data) stays, so those states are never swallowed.
 */
export function hideSection(state: SectionState, itemCount: number) {
  return itemCount === 0 && (state === 'empty' || state === 'available');
}

/** Two or three wins fold into one "N completed" row. A single win is shown as it is. */
export function winsFold(count: number) {
  return count >= 2;
}
