import { useMemo } from 'react';
import { useBoard } from '@/features/today/board/data/useBoard';
import { useBoardActions } from '@/features/today/board/data/useBoardActions';
import { openInOrder } from '@/features/today/board/logic/day';
import { localDate } from '@/features/today/time';
import type { PlanItem } from '@/features/today/types';

const SHOWN = 5;

/** Today's tasks for Focus. Without them (no signal, a free day) Focus works just the same. */
export function useFocusTasks() {
  const { board: confirmed, timezone, offline } = useBoard();
  const actions = useBoardActions(confirmed, timezone ?? 'unresolved', offline);
  const { board } = actions;
  const open = useMemo(() => (board ? openInOrder(board.items) : []), [board]);
  const allowed = (action: 'plan_item.create' | 'plan_item.complete') =>
    Boolean(board?.actions.includes(action));
  return {
    open,
    chips: open.slice(0, SHOWN),
    find: (id: string | null) => board?.items.find((item) => item.id === id),
    canComplete: allowed('plan_item.complete'),
    canAdd: allowed('plan_item.create'),
    complete: (item: PlanItem) => actions.complete(item),
    add: (title: string) =>
      actions.create({
        title,
        // The board may still be from before midnight.
        scheduled_for_date: localDate(new Date(), board!.timezone),
        timezone: board!.timezone,
        scheduled_start_at: null,
        scheduled_end_at: null,
        is_priority: false,
      }),
  };
}
