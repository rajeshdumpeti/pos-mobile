import { friendlyTime } from '@/features/today/presentation';
import { highlightedRow } from '@/features/today/smartStack';
import type { RowItem } from '@/features/today/TodayRow';
import type { DoneItem } from '@/features/today/CompletedFooter';
import type { PlanDateResource, PlanDayItem } from './validation';

export type PlanListRow = {
  key: string;
  item: RowItem;
  priority: boolean;
  /** Now / Next on today's date only. */
  label?: 'NOW' | 'NEXT' | 'LATER';
  /** "Past start time" on today's date only. */
  statusText?: string;
  /** "Times in <zone>" when the item's zone is not the device's. */
  zoneNote?: string;
  start: string | null;
  zone: string;
};

export type PlanList = {
  timed: PlanListRow[];
  anytime: PlanListRow[];
  done: DoneItem[];
  /** Key of the one highlighted row: today only, the first Now, else the first Next. */
  highlightKey?: string;
  pastStart: number;
  next?: PlanListRow;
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

/**
 * Plan's list: timed items first by start time, then untimed items, then the completed ones by
 * completion time. Now, Next and "Past start time" are worked out only for today's date.
 */
export function buildPlanList(
  items: readonly PlanDayItem[],
  relation: PlanDateResource['date_relation'],
  zone: string,
): PlanList {
  const today = relation === 'current';
  const open = items.filter((item) => !item.completed_at);
  const timedItems = open
    .filter((item) => item.scheduled_start_at)
    .sort((a, b) => Date.parse(a.scheduled_start_at!) - Date.parse(b.scheduled_start_at!));
  let nextTaken = false;
  const row = (item: PlanDayItem): PlanListRow => {
    let label: PlanListRow['label'];
    let statusText: string | undefined;
    if (today && item.scheduled_start_at) {
      if (item.timing_state === 'ongoing') label = 'NOW';
      else if (item.timing_state === 'upcoming') {
        label = nextTaken ? 'LATER' : 'NEXT';
        nextTaken = true;
      } else if (item.timing_state === 'past') statusText = 'Past start time';
    }
    return {
      key: item.id,
      item: asRowItem(item),
      priority: item.is_priority,
      label,
      statusText,
      zoneNote:
        item.timezone !== zone && item.scheduled_start_at ? `Times in ${item.timezone}` : undefined,
      start: item.scheduled_start_at,
      zone: item.timezone,
    };
  };
  const timed = timedItems.map(row);
  const anytime = open.filter((item) => !item.scheduled_start_at).map(row);
  const done = items
    .filter((item) => item.completed_at)
    .sort((a, b) => Date.parse(a.completed_at!) - Date.parse(b.completed_at!))
    .map<DoneItem>((item) => ({
      plan_item_id: item.id,
      title: item.title,
      completed_at: item.completed_at,
      timezone: item.timezone,
      action: item.action,
      scheduled_start_at: item.scheduled_start_at,
    }));
  const at = today ? highlightedRow(timed) : -1;
  return {
    timed,
    anytime,
    done,
    highlightKey: at >= 0 ? timed[at]!.key : undefined,
    pastStart: timed.filter((entry) => entry.statusText).length,
    next: timed.find((entry) => entry.label === 'NEXT'),
  };
}

/**
 * The line under "Your plan". Counts come from the server's summary. The "past start time" and
 * "next at" parts come from the loaded items, so they are left out while more pages exist.
 */
export function planSummaryLine(
  summary: PlanDateResource['summary'],
  relation: PlanDateResource['date_relation'],
  list: PlanList,
  hasMore: boolean,
): string | undefined {
  if (summary.total === 0) return undefined;
  if (summary.remaining === 0) return 'Everything planned for this day is done.';
  if (relation === 'future') return `${summary.total} planned`;
  if (relation === 'past') return `${summary.remaining} not finished`;
  const left = `${summary.remaining} left`;
  if (hasMore) return left;
  if (list.pastStart > 0)
    return `${left} · ${list.pastStart === 1 ? '1 past its start time' : `${list.pastStart} past their start time`}`;
  if (list.next?.start) return `${left} · next at ${friendlyTime(list.next.start, list.next.zone)}`;
  return `${left} · no set times`;
}
