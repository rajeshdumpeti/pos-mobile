import { foodFor } from '../foods/catalog';
import type { Food, FoodEntry, FoodPortion, Meal, OwnFood } from '../types';
import { foodFromOwn, foodFromPortion } from './numbers';

export type Offer = { food: Food; quantityMilli: number; inGrams: boolean };
const MOST_RECENT = 20;
const keyOf = (portion: FoodPortion) => portion.food_reference ?? `name:${portion.name}`;

/** One unit of a food. */
export const offerOf = (food: Food): Offer => ({ food, quantityMilli: 1000, inGrams: false });

/** With today's numbers of the list, or as it was eaten when the list no longer has it. */
export function offerFromPortion(portion: FoodPortion, own: readonly OwnFood[]): Offer {
  const reference = portion.food_reference;
  const mine = own.find((one) => reference === `own:${one.id}`);
  const food =
    (mine && foodFromOwn(mine)) ??
    (reference ? foodFor(reference) : undefined) ??
    foodFromPortion(portion);
  return {
    food,
    quantityMilli: portion.quantity_milli,
    inGrams: portion.is_in_grams && food.unitMilligrams !== null,
  };
}

/** What you often have for this meal first, then everything else you had. With the last amount. */
export function recentFoods(
  entries: readonly FoodEntry[],
  meal: Meal,
  own: readonly OwnFood[],
): Offer[] {
  const newest = [...entries].sort(
    (a, b) => b.local_date.localeCompare(a.local_date) || b.eaten_minute - a.eaten_minute,
  );
  const seen = new Set<string>();
  return [
    ...newest.filter((entry) => entry.meal === meal),
    ...newest.filter((entry) => entry.meal !== meal),
  ]
    .filter(({ portion }) => {
      const key = keyOf(portion);
      return seen.has(key) ? false : Boolean(seen.add(key));
    })
    .slice(0, MOST_RECENT)
    .map((entry) => offerFromPortion(entry.portion, own));
}
