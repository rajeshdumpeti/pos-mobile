import type { Food, NumbersFrom } from '../types';
import list from './list.json';

/**
 * The food list on the phone: fast, works without a signal and costs nothing. `sample` means the
 * numbers are rounded examples for building and testing. Before anyone else uses Food the list is
 * made from the official USDA files (`docs/food.md`), and then it says `usda`.
 */
type Row = [
  key: string,
  name: string,
  note: string,
  picture: string,
  one: string,
  many: string,
  grams: number,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
  group: string,
  words: string[],
];
const from: Record<string, NumbersFrom> = { packaged: 'label', indian: 'estimate' };
const thousand = (value: number) => Math.round(value * 1000);

export const isSampleList = list.source !== 'usda';

export const catalog: readonly Food[] = (list.foods as Row[]).map(
  ([
    key,
    name,
    note,
    picture,
    one,
    many,
    grams,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    group,
    words,
  ]) => ({
    reference: `pos:${key}`,
    name,
    note,
    picture,
    one,
    many,
    unitMilligrams: thousand(grams),
    nutrients: {
      energy_calories: thousand(calories),
      protein_milligrams: thousand(protein),
      carbs_milligrams: thousand(carbs),
      fat_milligrams: thousand(fat),
      fiber_milligrams: thousand(fiber),
    },
    from: from[group] ?? 'list',
    packaged: group === 'packaged',
    words: [name.toLowerCase(), ...words],
  }),
);

const byReference = new Map(catalog.map((food) => [food.reference, food]));
export const foodFor = (reference: string) => byReference.get(reference);
