import type { PlanItem, TodayBoard } from '../../types';

/** One change to the board: an item as it is now, or an item that is gone. */
export type BoardChange = { type: 'put'; item: PlanItem } | { type: 'gone'; id: string };

/**
 * The board after one change. The same function shows a tap at once and stores the server's
 * answer, so the numbers can never differ between the two.
 */
export function changeBoard(board: TodayBoard, change: BoardChange): TodayBoard {
  const id = change.type === 'put' ? change.item.id : change.id;
  const next = change.type === 'put' ? change.item : undefined;
  const same = (item: PlanItem) => item.id === id;
  const before = board.items.find(same) ?? board.earlier.find(same);
  const count = (item: PlanItem | undefined, date: string) =>
    item?.scheduled_for_date === date ? 1 : 0;
  const done = (item: PlanItem | undefined, date: string) =>
    item?.completed_at ? count(item, date) : 0;
  const items = board.items.filter((item) => !same(item));
  if (next && next.scheduled_for_date === board.local_date) items.push(next);
  const earlier = board.earlier.filter((item) => !same(item));
  const stillOpen = next && !next.completed_at && next.scheduled_for_date < board.local_date;
  if (stillOpen) {
    earlier.push(next);
    earlier.sort((a, b) => b.scheduled_for_date.localeCompare(a.scheduled_for_date));
  }
  const today = board.local_date;
  return {
    ...board,
    items,
    item_count: board.item_count - count(before, today) + count(next, today),
    completed_count: board.completed_count - done(before, today) + done(next, today),
    days: board.days.map((day) => ({
      ...day,
      item_count: day.item_count - count(before, day.local_date) + count(next, day.local_date),
      completed_count:
        day.completed_count - done(before, day.local_date) + done(next, day.local_date),
    })),
    earlier,
    earlier_count: board.earlier_count - (board.earlier.some(same) ? 1 : 0) + (stillOpen ? 1 : 0),
  };
}
