import { plural } from '../logic/numbers';
import type { Food, FoodNutrients, NumbersFrom } from '../types';
import list from './list.json';

/**
 * The food list on the phone: fast, works without a signal and costs nothing. Made from the official
 * list of the U.S. Department of Agriculture by `scripts/food/build-food-list.mjs`; never changed
 * by hand (`docs/food.md`).
 */
type Per100 = [calories: number, protein: number, carbs: number, fat: number, fiber: number];
type EverydayRow = [
  key: string,
  name: string,
  note: string,
  picture: string,
  one: string,
  many: string,
  grams: number,
  ...per100: Per100,
  mixed: number,
  words: string[],
];
type Row = [
  code: string,
  name: string,
  picture: string,
  one: string,
  grams: number,
  ...per100: Per100,
];

/** For one unit, in thousandths. */
function numbersOf(per100: Per100, grams: number): FoodNutrients {
  const [energy_calories, protein, carbs, fat, fiber] = per100.map((value) =>
    Math.round(value * grams * 10),
  ) as Per100;
  return {
    energy_calories,
    protein_milligrams: protein,
    carbs_milligrams: carbs,
    fat_milligrams: fat,
    fiber_milligrams: fiber,
  };
}

/** What people eat and say every day, with short names. Also what a spoken meal is matched with. */
export const everyday: readonly Food[] = (list.everyday as unknown as EverydayRow[]).map((row) => {
  const [key, name, note, picture, one, many, grams, a, b, c, d, e, mixed, words] = row;
  const from: NumbersFrom = mixed ? 'estimate' : 'list';
  return {
    reference: `pos:${key}`,
    name,
    note,
    picture,
    one,
    many,
    unitMilligrams: Math.round(grams * 1000),
    nutrients: numbersOf([a, b, c, d, e], grams),
    from,
    words: [name.toLowerCase(), ...words],
  };
});

let rest: readonly Food[] | undefined;
/** The other 4,000 and more. Made the first time that somebody searches, not when POS opens. */
export function allFoods(): readonly Food[] {
  rest ??= (list.all as unknown as Row[]).map(
    ([code, name, picture, one, grams, ...per100]): Food => ({
      reference: `usda:${code}`,
      name,
      note: '',
      picture,
      one,
      many: plural(one),
      unitMilligrams: Math.round(grams * 1000),
      nutrients: numbersOf(per100, grams),
      from: 'list',
      words: [name.toLowerCase()],
    }),
  );
  return rest;
}

const usual = new Map(everyday.map((food) => [food.reference, food]));
export const foodFor = (reference: string) =>
  usual.get(reference) ??
  (reference.startsWith('usda:')
    ? allFoods().find((food) => food.reference === reference)
    : undefined);
