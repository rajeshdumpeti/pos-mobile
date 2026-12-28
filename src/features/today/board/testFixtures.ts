// Synthetic test data only. Monday January 18, 2027, in New York.
import type { PlanItem, TodayBoard } from '../types';

export const ZONE = 'America/New_York';
export const TODAY = '2027-01-18';
export const at = (clock: string, date = TODAY) => `${date}T${clock}:00-05:00`;

let made = 0;
export function task(title: string, over: Partial<PlanItem> = {}): PlanItem {
  made += 1;
  return {
    id: `30000000-0000-4000-8000-${String(made).padStart(12, '0')}`,
    title,
    scheduled_for_date: TODAY,
    timezone: ZONE,
    scheduled_start_at: null,
    scheduled_end_at: null,
    is_priority: false,
    completed_at: null,
    created_at: '2027-01-18T12:00:00Z',
    updated_at: '2027-01-18T12:00:00Z',
    version: 1,
    ...over,
  };
}
export const doneAt = '2027-01-18T13:30:00Z';

export function boardFixture(
  items: PlanItem[] = [],
  earlier: PlanItem[] = [],
  over: Partial<TodayBoard> = {},
): TodayBoard {
  const completed = items.filter((item) => item.completed_at).length;
  return {
    contract_version: '1.0',
    generated_at: '2027-01-18T14:00:00Z',
    timezone: ZONE,
    local_date: TODAY,
    items,
    item_count: items.length,
    completed_count: completed,
    days: [12, 13, 14, 15, 16, 17, 18].map((day) => {
      const local_date = `2027-01-${day}`;
      const old = earlier.filter((item) => item.scheduled_for_date === local_date).length;
      return local_date === TODAY
        ? { local_date, item_count: items.length, completed_count: completed }
        : { local_date, item_count: old, completed_count: 0 };
    }),
    earlier,
    earlier_count: earlier.length,
    actions: ['plan_item.create', 'plan_item.view', 'plan_item.update', 'plan_item.complete'],
    ...over,
  };
}
