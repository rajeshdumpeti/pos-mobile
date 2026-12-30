import type { FoodEntry, FoodSettings } from '../types';
import { totalOf, valueOf, portionsOf, wholeNumber, type Total } from './numbers';
import { knownTotals } from './week';

/** The food of one week, as Review shows it. */
export type WeekFood = {
  /** Monday first. */
  dates: readonly string[];
  today: string;
  settings: FoodSettings;
  /** Only the entries of this week. */
  entries: readonly FoodEntry[];
};

/** Fewer known days than this are no average, only chance. */
const ENOUGH_DAYS = 3;

/** Protein of each day. Undefined: nothing is known, which is never zero. */
export const proteinDays = ({ dates, entries }: WeekFood): (Total | undefined)[] =>
  knownTotals(dates, entries, 'protein');

/** The number of the card. Today is not over, so it is not in the average. */
export function weekProtein(food: WeekFood): { number: string; line: string; spoken: string } {
  const totals = proteinDays(food);
  const known = totals.filter((total) => total !== undefined).length;
  if (!known) return { number: 'Not logged', line: 'yet', spoken: 'Not logged yet' };
  const over = totals.filter(
    (total, index): total is Total => total !== undefined && food.dates[index]! < food.today,
  );
  if (over.length < ENOUGH_DAYS) {
    const days = `${known} ${known === 1 ? 'day' : 'days'}`;
    return { number: days, line: 'logged', spoken: `${days} logged` };
  }
  const atLeast = over.some((total) => total.atLeast);
  const grams = wholeNumber(over.reduce((sum, total) => sum + total.value, 0) / over.length);
  return {
    number: `${atLeast ? '≥ ' : ''}${grams} g`,
    line: 'protein a day',
    spoken: `${atLeast ? 'At least ' : ''}${grams} grams of protein a day, from ${over.length} known days`,
  };
}

export type ProteinSource = { name: string; picture: string; times: number; grams: number };
/** The foods that gave the most protein. The same food on two days is one line. */
export function proteinSources(entries: readonly FoodEntry[], most = 5): ProteinSource[] {
  const found = new Map<string, ProteinSource>();
  for (const { portion } of entries) {
    const grams = valueOf(portion, 'protein') ?? 0;
    const old = found.get(portion.name);
    found.set(portion.name, {
      name: portion.name,
      picture: old?.picture ?? portion.picture,
      times: (old?.times ?? 0) + 1,
      grams: (old?.grams ?? 0) + grams,
    });
  }
  return [...found.values()]
    .filter((one) => one.grams >= 0.5)
    .sort((a, b) => b.grams - a.grams || a.name.localeCompare(b.name))
    .slice(0, most);
}

export const proteinOf = (entries: readonly FoodEntry[]) => totalOf(portionsOf(entries), 'protein');
