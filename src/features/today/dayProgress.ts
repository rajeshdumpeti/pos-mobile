import type { PlanDayItem } from '@/features/plan/validation';
import type { RowItem } from './TodayRow';

/** What the score would be with one more item done. Halves round up, the same rule as the backend. */
export function percentWithOneMore(done: number, total: number): number {
  return Math.floor(((done + 1) * 100) / total + 0.5);
}

/** The line under the progress bar in "Your day so far". Never invents a number. */
export function progressLine(done: number, total: number): string {
  if (total === 0) return 'Nothing planned for today yet.';
  if (done >= total) return 'Everything planned for today is done.';
  return `Finish one more to reach ${percentWithOneMore(done, total)}%`;
}

export type SheetRow = {
  item: RowItem;
  label?: 'NOW';
  priority: boolean;
};

const asRowItem = (item: PlanDayItem): RowItem => ({
  plan_item_id: item.id,
  title: item.title,
  scheduled_start_at: item.scheduled_start_at,
  scheduled_end_at: item.scheduled_end_at,
  timezone: item.timezone,
  completed_at: item.completed_at,
  action: item.action,
});

/** The "N left" and "N done" lists: timed items first by start time, done items by completion time. */
export function splitDay(items: readonly PlanDayItem[]) {
  const left = items
    .filter((item) => !item.completed_at)
    .sort((a, b) => {
      if (a.scheduled_start_at && b.scheduled_start_at)
        return Date.parse(a.scheduled_start_at) - Date.parse(b.scheduled_start_at);
      if (a.scheduled_start_at) return -1;
      if (b.scheduled_start_at) return 1;
      return 0;
    })
    .map<SheetRow>((item) => ({
      item: asRowItem(item),
      label: item.timing_state === 'ongoing' || item.timing_state === 'past' ? 'NOW' : undefined,
      priority: item.is_priority,
    }));
  const done = items
    .filter((item) => item.completed_at)
    .sort((a, b) => Date.parse(a.completed_at!) - Date.parse(b.completed_at!))
    .map<SheetRow>((item) => ({ item: asRowItem(item), priority: false }));
  return { left, done };
}

/** True when the loaded lists and the score agree. Only then are the lists shown. */
export function listsMatchScore(
  rows: { left: number; done: number },
  score: { numerator: number; denominator: number },
) {
  return rows.done === score.numerator && rows.left + rows.done === score.denominator;
}
