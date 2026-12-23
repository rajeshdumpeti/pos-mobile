import { planContext, validCalendarDate, type PlanContext } from './calendar';
import { localDate, timestampMatchesZone } from '@/features/today/time';

/**
 * What New item gets from a tapped free gap: the date and a start time. The route value is
 * checked; if it is bad, from another date, or already past, the result is empty and New item
 * opens as for today.
 */
export function parseGapStart(
  params: { origin?: unknown; selectedDate?: unknown; startAt?: unknown },
  zone: string | undefined,
  now: Date = new Date(),
): { context?: PlanContext; start?: string } {
  const context = planContext(params.origin, params.selectedDate);
  if (params.startAt === undefined) return { context };
  const start = params.startAt;
  if (
    !zone ||
    !context ||
    typeof start !== 'string' ||
    !validCalendarDate(context.selectedDate) ||
    !timestampMatchesZone(start, zone) ||
    start.slice(0, 10) !== context.selectedDate ||
    localDate(new Date(start), zone) !== context.selectedDate ||
    Date.parse(start) <= now.getTime()
  )
    return {};
  return { context, start };
}
