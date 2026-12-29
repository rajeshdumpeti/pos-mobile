import { wallTimeCandidates } from '@/features/today/presentation';
import { timestampInZone } from '@/features/today/time';

/** The free-time rules for Plan's gaps and Plan my day. Pure: no network, no clock of its own. */
export const DAY_START_MINUTE = 8 * 60;
export const DAY_END_MINUTE = 22 * 60;
/** How long a task with no end time holds. */
export const DEFAULT_TASK_MINUTES = 30;
/** The shortest free stretch that is shown or used. */
export const MIN_GAP_MINUTES = 30;
/** On today, the first gap starts at "now" rounded up to this. */
export const NOW_ROUND_MINUTES = 15;
/** Suggested start times land on this. */
export const QUARTER_MINUTES = 15;

export const MINUTE_MS = 60_000;

export type TimedLike = {
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  completed_at: string | null;
};

export type Gap = {
  startMs: number;
  endMs: number;
  /** Offset timestamps in the Plan zone, ready for a form. */
  start: string;
  end: string;
};

export const ceilTo = (ms: number, minutes: number) =>
  Math.ceil(ms / (minutes * MINUTE_MS)) * minutes * MINUTE_MS;

export const isoOf = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');

/** The 8:00 AM to 10:00 PM window of a date in a zone, as instants. Undefined if either time is skipped. */
export function dayWindow(
  date: string,
  zone: string,
): { startMs: number; endMs: number } | undefined {
  const start = wallTimeCandidates(date, '08:00', zone)[0];
  const end = wallTimeCandidates(date, '22:00', zone).at(-1);
  if (!start || !end) return undefined;
  return { startMs: Date.parse(start), endMs: Date.parse(end) };
}

/** The time a task holds, as instants. A task with no end holds DEFAULT_TASK_MINUTES. */
export function holdOf(item: TimedLike): { startMs: number; endMs: number } | undefined {
  if (!item.scheduled_start_at) return undefined;
  const startMs = Date.parse(item.scheduled_start_at);
  if (!Number.isFinite(startMs)) return undefined;
  const end = item.scheduled_end_at ? Date.parse(item.scheduled_end_at) : NaN;
  const endMs =
    Number.isFinite(end) && end > startMs ? end : startMs + DEFAULT_TASK_MINUTES * MINUTE_MS;
  return { startMs, endMs };
}

export function toGap(startMs: number, endMs: number, zone: string): Gap {
  return {
    startMs,
    endMs,
    start: timestampInZone(isoOf(startMs), zone),
    end: timestampInZone(isoOf(endMs), zone),
  };
}

/**
 * The free stretches of a day. Instants are compared, never text, so clock changes and other
 * zones come out right. Completed tasks hold no time. A task past the window blocks only up to
 * its end. Past dates have no gaps; on today the first gap starts at now, rounded up.
 */
export function freeGaps({
  date,
  zone,
  relation,
  now,
  items,
}: {
  date: string;
  zone: string;
  relation: 'past' | 'current' | 'future';
  now: Date;
  items: readonly TimedLike[];
}): Gap[] {
  if (relation === 'past') return [];
  const window = dayWindow(date, zone);
  if (!window) return [];
  const from =
    relation === 'current'
      ? Math.max(window.startMs, ceilTo(now.getTime(), NOW_ROUND_MINUTES))
      : window.startMs;
  if (from >= window.endMs) return [];
  const busy = items
    .filter((item) => !item.completed_at)
    .flatMap((item) => {
      const hold = holdOf(item);
      return hold ? [hold] : [];
    })
    .map((hold) => ({
      startMs: Math.max(hold.startMs, from),
      endMs: Math.min(hold.endMs, window.endMs),
    }))
    .filter((hold) => hold.endMs > hold.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  const gaps: Gap[] = [];
  let cursor = from;
  const close = (until: number) => {
    if (until - cursor >= MIN_GAP_MINUTES * MINUTE_MS) gaps.push(toGap(cursor, until, zone));
  };
  for (const hold of busy) {
    if (hold.startMs > cursor) close(hold.startMs);
    cursor = Math.max(cursor, hold.endMs);
  }
  close(window.endMs);
  return gaps;
}

/** The shortest free time worth a card of its own. */
export const LONG_GAP_MINUTES = 60;
/** The longest free stretch, the first one when two are equal. Nothing when all are short. */
export function longestGap(gaps: readonly Gap[]): Gap | undefined {
  const length = (gap: Gap) => gap.endMs - gap.startMs;
  const best = gaps.reduce<Gap | undefined>(
    (longest, gap) => (longest && length(longest) >= length(gap) ? longest : gap),
    undefined,
  );
  return best && length(best) >= LONG_GAP_MINUTES * MINUTE_MS ? best : undefined;
}
