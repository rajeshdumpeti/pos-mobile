import { friendlyTime } from './presentation';
import type { PlanSummary, SectionState, TodayResource } from './types';

export type RestRow = {
  item: PlanSummary;
  /** Up Next's NOW / NEXT / LATER label, when the row came from Up Next. */
  label?: 'NOW' | 'NEXT' | 'LATER';
  priority: boolean;
};

/**
 * "Rest of today": Up Next in the backend's order, then Top Priorities that Up Next does not
 * already show. A task never appears twice. A task is a priority when the backend lists it in
 * `top_priorities` (an item summary carries no `is_priority`).
 *
 * `more` is the "+N more in Plan" number: the larger of the backend's `hidden_count` and the
 * incomplete items still left (`daily_status.remaining`) after the rows shown. It is 0 when
 * `showMore` is false (loading, failed, offline or stale) and `remaining` counts only while the
 * daily status is available.
 *
 * `completed` is the larger of `daily_status.completed` and the wins the backend returned. The
 * wins list holds at most what the backend sends (3), so `listed < completed` means "see Plan".
 */
export function restOfToday(data: TodayResource, showMore: boolean) {
  const priorityIds = new Set(data.top_priorities.items.map((item) => item.plan_item_id));
  const upNext: RestRow[] = data.up_next.items.map((entry) => ({
    item: entry.item,
    label: entry.label,
    priority: priorityIds.has(entry.item.plan_item_id),
  }));
  const shown = new Set(upNext.map((row) => row.item.plan_item_id));
  const priorities: RestRow[] = data.top_priorities.items
    .filter((item) => !shown.has(item.plan_item_id))
    .map((item) => ({ item, priority: true }));
  const rows = [...upNext, ...priorities];
  const status = data.daily_status.state === 'available' ? data.daily_status : undefined;
  const more = showMore
    ? Math.max(data.up_next.hidden_count ?? 0, (status?.remaining ?? 0) - rows.length, 0)
    : 0;
  const wins = data.wins.items;
  const completed = Math.max(status?.completed ?? 0, wins.length);
  return { rows, more, wins, completed, moreInPlan: completed > wins.length };
}

/** The distinct section messages (error, partial, stale, unavailable, no data) to keep showing. */
export function sectionMessages(data: TodayResource) {
  const states = [data.up_next.state, data.top_priorities.state, data.wins.state];
  return [...new Set(states.filter((state) => state !== 'available' && state !== 'empty'))];
}

/** The one row that gets the accentSoft fill: the first NOW row, otherwise the first NEXT row. */
export function highlightedRow(rows: readonly { label?: string }[]): number {
  const now = rows.findIndex((row) => row.label === 'NOW');
  return now >= 0 ? now : rows.findIndex((row) => row.label === 'NEXT');
}

export type RestSummary =
  { kind: 'text'; text: string } | { kind: 'state'; state: SectionState } | undefined;

/**
 * The line under "Rest of today". First match wins: everything done, items past their start time,
 * an upcoming timed item, otherwise no set times. "Left" is `daily_status.remaining`. When the
 * daily status is not available the screen shows that state's own message and no number.
 */
export function restSummary(data: TodayResource): RestSummary {
  const status = data.daily_status;
  if (status.state !== 'available') return { kind: 'state', state: status.state };
  if (status.eligible === 0) return undefined;
  if (status.remaining === 0)
    return { kind: 'text', text: 'Everything planned for today is done.' };
  const left = `${status.remaining} left`;
  if (status.overdue > 0)
    return {
      kind: 'text',
      text: `${left} · ${status.overdue === 1 ? '1 past its start time' : `${status.overdue} past their start time`}`,
    };
  const next = data.up_next.items.find(
    (entry) => entry.label === 'NEXT' && entry.item.scheduled_start_at,
  );
  if (next?.item.scheduled_start_at)
    return {
      kind: 'text',
      text: `${left} · next at ${friendlyTime(next.item.scheduled_start_at, next.item.timezone)}`,
    };
  return { kind: 'text', text: `${left} · no set times` };
}
