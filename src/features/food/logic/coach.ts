import { foodFor } from '../foods/catalog';
import type { Avoided, Food, FoodEntry, FoodSettings } from '../types';
import { portionsOf, totalOf, valueOf, wholeNumber } from './numbers';

/** One line, two ideas at most, and why. Fixed rules, no AI. */
export type FoodCoach = { line: string; why: string; ideas: Food[]; about?: 'protein' | 'fiber' };

const ideas: Record<'protein' | 'fiber', [reference: string, ...has: Avoided[]][]> = {
  protein: [
    ['pos:chicken-breast', 'meat'],
    ['pos:tuna', 'fish'],
    ['pos:greek-yogurt', 'dairy'],
    ['pos:salmon', 'fish'],
    ['pos:tofu'],
    ['pos:cottage-cheese', 'dairy'],
    ['pos:egg', 'eggs'],
    ['pos:lentils'],
  ],
  fiber: [
    ['pos:black-beans'],
    ['pos:raspberries'],
    ['pos:lentils'],
    ['pos:avocado'],
    ['pos:chickpeas'],
    ['pos:apple'],
    ['pos:oatmeal', 'gluten'],
  ],
};
/** After this hour POS never asks anyone to eat more. */
const LATE = 21 * 60;
const NOT_A_PLAN = 'These are ideas, not a diet plan. Check the label if you have an allergy.';

/** Two foods that come closest to what is left, never one that was eaten today or is not eaten. */
export function ideasFor(
  about: 'protein' | 'fiber',
  eatenToday: readonly FoodEntry[],
  settings: FoodSettings,
  left: number,
): Food[] {
  const eaten = new Set(eatenToday.map((entry) => entry.portion.food_reference));
  const amount = (food: Food) =>
    valueOf({ nutrients: food.nutrients, quantity_milli: 1000 }, about) ?? 0;
  return ideas[about]
    .filter(
      ([reference, ...has]) => !eaten.has(reference) && !has.some((one) => avoids(settings, one)),
    )
    .flatMap(([reference]) => foodFor(reference) ?? [])
    .sort((a, b) => Math.abs(amount(a) - left) - Math.abs(amount(b) - left))
    .slice(0, 2);
}

export function foodCoach({
  entries,
  settings,
  minute,
  isToday,
}: {
  /** Of the day that is shown. */
  entries: readonly FoodEntry[];
  settings: FoodSettings;
  minute: number;
  isToday: boolean;
}): FoodCoach {
  const portions = portionsOf(entries);
  const protein = totalOf(portions, 'protein');
  const fiber = totalOf(portions, 'fiber');
  const soFar = `${wholeNumber(protein.value)} g protein and ${wholeNumber(fiber.value)} g fiber`;
  const plain = (line: string, why: string): FoodCoach => ({ line, why, ideas: [] });
  if (!isToday)
    return plain(
      entries.length
        ? `${soFar} on this day.`
        : 'I don’t know about this day. You can still add it.',
      'You can add or change food on earlier days. Every chart is counted again.',
    );
  if (!entries.length)
    return plain(
      minute < 660 && minute >= 240
        ? 'Good morning. What’s for breakfast?'
        : 'I don’t know what you ate today. Tell me when you like.',
      'I only count what you tell me. Nothing logged means unknown, not zero.',
    );
  const proteinLeft = settings.protein_goal_grams - protein.value;
  const fiberLeft = settings.fiber_goal_grams - fiber.value;
  if (proteinLeft <= 5 && fiberLeft <= 2)
    return plain(
      'Protein and fiber are there for today. Nice day.',
      `${soFar}. Your goals are ${settings.protein_goal_grams} g and ${settings.fiber_goal_grams} g.`,
    );
  if (minute >= LATE || minute < 240)
    return plain(`${soFar} today. That’s fine.`, 'It is late, so I don’t suggest more food today.');
  const about =
    fiberLeft / settings.fiber_goal_grams > proteinLeft / settings.protein_goal_grams
      ? 'fiber'
      : 'protein';
  const left = about === 'fiber' ? fiberLeft : proteinLeft;
  const fits = ideasFor(about, entries, settings, left);
  return {
    line: `${wholeNumber(left)} g ${about} to go.${fits.length ? ' This would help:' : ''}`,
    why: `Your ${about} goal is ${
      about === 'fiber' ? settings.fiber_goal_grams : settings.protein_goal_grams
    } g and you logged ${wholeNumber(about === 'fiber' ? fiber.value : protein.value)} g. ${NOT_A_PLAN}`,
    ideas: fits,
    about,
  };
}
const avoids = (settings: FoodSettings, what: Avoided) => settings.avoided.includes(what);
