import type { DayArcItem } from '@/design-system/daylight';
import { minutesInZone } from './time';
import type { PlanSummary, TodayResource } from './types';

/**
 * The dots on the day arc: every timed item Today knows about, once. Done is green, an
 * incomplete priority is the strong accent, anything else still to come is grey. Items with no
 * start time have no place on the arc and are left out.
 */
export function dayArcItems(data: TodayResource): DayArcItem[] {
  const priorities = new Set(
    data.top_priorities.items.filter((item) => !item.completed_at).map((item) => item.plan_item_id),
  );
  const seen = new Map<string, PlanSummary>();
  for (const item of [
    ...data.up_next.items.map((entry) => entry.item),
    ...data.top_priorities.items,
    ...data.wins.items,
  ]) {
    if (!seen.has(item.plan_item_id)) seen.set(item.plan_item_id, item);
  }
  return [...seen.values()]
    .filter((item) => item.scheduled_start_at)
    .map((item) => ({
      minutes: minutesInZone(item.scheduled_start_at!, item.timezone),
      state: item.completed_at
        ? ('done' as const)
        : priorities.has(item.plan_item_id)
          ? ('priority' as const)
          : ('upcoming' as const),
    }));
}
