import { addDays } from '@/features/workout/logic/dates';
import type { FoodEntry, FoodSettings } from '../types';
import { ofDay } from './day';
import { portionsOf, totalOf } from './numbers';

const proteinOf = (entries: readonly FoodEntry[]) => totalOf(portionsOf(entries), 'protein');

/**
 * What the coach says when exactly this food brought today's protein to the goal. Nothing
 * otherwise. Never a number and never calories: others may hear it.
 */
export function goalSpoken(
  entries: readonly FoodEntry[],
  added: readonly string[],
  settings: Pick<FoodSettings, 'protein_goal_grams'>,
  today: string,
): string | undefined {
  const goal = settings.protein_goal_grams;
  const now = ofDay(entries, today);
  const before = proteinOf(now.filter((entry) => !added.includes(entry.id))).value;
  const total = proteinOf(now).value;
  if (before >= goal || total < goal) return undefined;
  const yesterday = proteinOf(ofDay(entries, addDays(today, -1)));
  const compared =
    yesterday.value >= goal
      ? ' Two days in a row.'
      : // A day with an unknown number could have been more.
        yesterday.value > 0 && !yesterday.atLeast
        ? ' More than yesterday.'
        : '';
  return `You reached your protein goal today.${compared}`;
}
