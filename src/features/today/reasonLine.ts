import { friendlyTime } from './presentation';
import type { RecommendationCode, TodayResource } from './types';
import type { PlanDateResource } from '@/features/plan/validation';

/** What the recommended item is doing right now, in words the cards turn into one plain line. */
export type ReasonKind = 'ongoing' | 'past' | 'upcoming' | 'unscheduled' | 'pastRemaining';

/**
 * One plain reason line for the recommended item. Returns undefined when the line needs a time
 * that is missing, so the screen keeps the server's own text instead of guessing.
 */
export function reasonLine(
  kind: ReasonKind,
  priority: boolean,
  start?: string | null,
  zone?: string,
): string | undefined {
  switch (kind) {
    case 'ongoing':
      return 'Happening now.';
    case 'past':
      return 'Its start time has passed.';
    case 'pastRemaining':
      return 'Not finished on this day.';
    case 'unscheduled':
      return priority ? 'A priority with no time set.' : 'No time set yet.';
    case 'upcoming': {
      if (!start || !zone) return undefined;
      const at = friendlyTime(start, zone);
      return priority ? `Your next priority, at ${at}.` : `Next, at ${at}.`;
    }
  }
}

type PlanCode = PlanDateResource['insight']['code'];

/** Plan's insight codes. The complete, empty and unavailable codes have no item: server text. */
export function planInsightKind(
  code: PlanCode,
): { kind: ReasonKind; priority: boolean } | undefined {
  const priority = code.endsWith('_priority');
  const base = code.replace(/_priority$/, '');
  switch (base) {
    case 'current_ongoing':
      return { kind: 'ongoing', priority };
    case 'current_past':
      return { kind: 'past', priority };
    case 'current_upcoming':
    case 'future_scheduled':
      return { kind: 'upcoming', priority };
    case 'current_unscheduled':
    case 'future_unscheduled':
      return { kind: 'unscheduled', priority };
    case 'past_remaining':
      return { kind: 'pastRemaining', priority };
    default:
      return undefined;
  }
}

/** Today's recommendation codes. */
export function todayInsightKind(
  code: RecommendationCode,
): { kind: ReasonKind; priority: boolean } | undefined {
  const priority = code.startsWith('priority_');
  switch (code) {
    case 'priority_past_start':
    case 'past_start':
      return { kind: 'past', priority };
    case 'priority_upcoming':
    case 'upcoming':
      return { kind: 'upcoming', priority };
    case 'priority_unscheduled':
    case 'unscheduled':
      return { kind: 'unscheduled', priority };
    default:
      return undefined;
  }
}

/**
 * Today's Next Best Action with the real task name: the item the server points at, found in
 * Today's own lists. Undefined when the item is not there (the current text stays).
 */
export function todayHero(
  data: TodayResource,
): { id: string; title: string; reason: string; completed: boolean } | undefined {
  const { plan_item_id: id, code, evidence } = data.next_best_action;
  const kind = todayInsightKind(code);
  if (!id || !kind) return undefined;
  const lists = [
    ...data.up_next.items.map((entry) => entry.item),
    ...data.top_priorities.items,
    ...data.wins.items,
  ];
  const item = lists.find((entry) => entry.plan_item_id === id);
  if (!item) return undefined;
  const reason = reasonLine(
    kind.kind,
    kind.priority,
    item.scheduled_start_at ?? evidence.scheduled_start_at,
    item.timezone,
  );
  return reason
    ? { id, title: item.title, reason, completed: Boolean(item.completed_at) }
    : undefined;
}
