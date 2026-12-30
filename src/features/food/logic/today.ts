import type { FoodEntry, FoodSettings } from '../types';
import { ideasFor } from './coach';
import { ofDay } from './day';
import { portionsOf, totalLabel, totalOf, valueOf, wholeNumber, type Total } from './numbers';

/** What Today and its Coach know about food. */
export type FoodToday = {
  protein: Total;
  goal: number;
  /** "62 of 110 g protein", or that nothing is known yet. */
  line: string;
  isKnown: boolean;
  /** Lunch time is over, this person logs food, and there is no lunch. Unknown, never "not eaten". */
  isLunchOpen: boolean;
  /** Enough is left to say something, with one idea that covers part of it. */
  left?: { grams: number; idea?: string };
};

const AFTER_LUNCH = 14 * 60 + 30;
const LUNCH_FROM = 11 * 60;
/** Less than this is not worth a word. */
const WORTH_SAYING = 15;
/** Food with less protein than this is no idea. */
const HELPS = 8;

/** Something this person ate lately comes first, with the amount they had. */
function ideaFor(
  entries: readonly FoodEntry[],
  settings: FoodSettings,
  today: string,
  left: number,
) {
  const eaten = new Set(ofDay(entries, today).map((entry) => entry.portion.name));
  // POS only knows for its own ideas what is in them, so nothing avoided can slip in.
  const known = settings.avoided.length
    ? []
    : entries
        .filter((entry) => entry.local_date !== today && !eaten.has(entry.portion.name))
        .map(({ portion }) => ({ name: portion.name, grams: valueOf(portion, 'protein') ?? 0 }))
        .filter((one) => one.grams >= HELPS)
        .sort((a, b) => Math.abs(a.grams - left) - Math.abs(b.grams - left));
  if (known[0])
    return `${known[0].name}, like the other day, has ${wholeNumber(known[0].grams)} g.`;
  const [food] = ideasFor('protein', ofDay(entries, today), settings, left);
  if (!food) return undefined;
  const grams = valueOf({ nutrients: food.nutrients, quantity_milli: 1000 }, 'protein') ?? 0;
  return `${food.name} has ${wholeNumber(grams)} g.`;
}

export function foodToday({
  entries,
  settings,
  today,
  minute,
}: {
  /** The last 14 days. */
  entries: readonly FoodEntry[];
  settings: FoodSettings;
  today: string;
  minute: number;
}): FoodToday {
  const now = ofDay(entries, today);
  const protein = totalOf(portionsOf(now), 'protein');
  const goal = settings.protein_goal_grams;
  const grams = goal - protein.value;
  return {
    protein,
    goal,
    line: now.length ? `${totalLabel(protein)} of ${goal} g protein` : 'Nothing logged yet',
    isKnown: now.length > 0,
    isLunchOpen:
      minute >= AFTER_LUNCH &&
      entries.some((entry) => entry.local_date < today) &&
      !now.some((entry) => entry.meal === 'lunch' || entry.eaten_minute >= LUNCH_FROM),
    left:
      now.length && grams > WORTH_SAYING
        ? { grams: Math.round(grams), idea: ideaFor(entries, settings, today, grams) }
        : undefined,
  };
}
