import { DEFAULT_TASK_MINUTES, MINUTE_MS, holdOf, type Gap } from './freeTime';
import type { PlanListRow } from './planList';

export type TimelineEntry =
  { kind: 'task'; row: PlanListRow; minutes: number } | { kind: 'gap'; gap: Gap };

/** Tasks of an hour or more are a little taller, up to this. */
export const TIMELINE_CARD_MIN = 66;
export const TIMELINE_CARD_MAX = 96;

/** How long a timed task is, in minutes. No end time counts as the default. */
export function taskMinutes(row: PlanListRow): number {
  const hold = holdOf({
    scheduled_start_at: row.item.scheduled_start_at,
    scheduled_end_at: row.item.scheduled_end_at,
    completed_at: null,
  });
  return hold ? Math.round((hold.endMs - hold.startMs) / MINUTE_MS) : DEFAULT_TASK_MINUTES;
}

/** The card height for a task: 66, or from 72 up to 96 for an hour or more. */
export function cardHeight(minutes: number): number {
  if (minutes < 60) return TIMELINE_CARD_MIN;
  return Math.min(TIMELINE_CARD_MAX, Math.round(72 + (minutes - 60) * 0.4));
}

/**
 * The timed tasks in start order with the free gaps between them. Overlapping tasks simply follow
 * one another in start order. A gap goes before the first task that starts at or after it.
 */
export function buildTimeline(rows: readonly PlanListRow[], gaps: readonly Gap[]): TimelineEntry[] {
  const tasks = rows
    .filter((row) => row.item.scheduled_start_at)
    .map((row) => ({ row, at: Date.parse(row.item.scheduled_start_at!) }))
    .sort((a, b) => a.at - b.at);
  const entries: TimelineEntry[] = [];
  let next = 0;
  for (const gap of [...gaps].sort((a, b) => a.startMs - b.startMs)) {
    while (next < tasks.length && tasks[next]!.at < gap.startMs) {
      entries.push({ kind: 'task', row: tasks[next]!.row, minutes: taskMinutes(tasks[next]!.row) });
      next += 1;
    }
    entries.push({ kind: 'gap', gap });
  }
  for (; next < tasks.length; next += 1)
    entries.push({ kind: 'task', row: tasks[next]!.row, minutes: taskMinutes(tasks[next]!.row) });
  return entries;
}
