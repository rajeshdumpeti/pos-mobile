import type { FoodEntry, Nutrient } from '../types';
import { ofDay } from './day';
import { portionsOf, totalOf, wholeNumber, type Total } from './numbers';

/** One total for each day. A day without any food is unknown, never zero. */
export const knownTotals = (
  days: readonly string[],
  entries: readonly FoodEntry[],
  nutrient: Nutrient,
): (Total | undefined)[] =>
  days.map((date) => {
    const eaten = ofDay(entries, date);
    return eaten.length ? totalOf(portionsOf(eaten), nutrient) : undefined;
  });

export function averageLine(
  totals: readonly (Total | undefined)[],
  unit: string,
  /** Today is in the picture, but not in the average. */
  withToday = true,
): string {
  const known = totals.filter((total) => total !== undefined);
  if (!known.length)
    return withToday
      ? 'Your average shows here after your first day.'
      : 'Nothing was logged in this week.';
  const average = known.reduce((sum, total) => sum + total.value, 0) / known.length;
  return `Average ${known.some((total) => total.atLeast) ? 'at least ' : ''}${wholeNumber(average)} ${unit} from ${known.length} known ${known.length === 1 ? 'day' : 'days'}${withToday ? ' before today' : ''}`;
}
