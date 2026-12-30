import type { Food, FoodEntry, FoodNutrients, FoodPortion, Nutrient, OwnFood } from '../types';

const field = {
  calories: 'energy_calories',
  protein: 'protein_milligrams',
  carbs: 'carbs_milligrams',
  fat: 'fat_milligrams',
  fiber: 'fiber_milligrams',
} as const satisfies Record<Nutrient, keyof FoodNutrients>;

export const nutrientWords: Record<Nutrient, { name: string; short: string; unit: string }> = {
  calories: { name: 'Calories', short: 'kcal', unit: 'kcal' },
  protein: { name: 'Protein', short: 'P', unit: 'g' },
  carbs: { name: 'Carbs', short: 'C', unit: 'g' },
  fat: { name: 'Fat', short: 'F', unit: 'g' },
  fiber: { name: 'Fiber', short: 'Fiber', unit: 'g' },
};
/** The three small charts. */
export const mainNutrients = ['protein', 'carbs', 'fiber'] as const;
export const allNutrients = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;

type Amount = Pick<FoodPortion, 'nutrients' | 'quantity_milli'>;
/** Kilocalories or grams of what was eaten. Nothing when nobody knows it. */
export function valueOf(portion: Amount, nutrient: Nutrient): number | null {
  const one = portion.nutrients[field[nutrient]];
  return one === null ? null : (one * portion.quantity_milli) / 1_000_000;
}

export type Total = {
  value: number;
  /** One of the foods has no number, so the real total is at least this. */
  atLeast: boolean;
};
export function totalOf(portions: readonly Amount[], nutrient: Nutrient): Total {
  let value = 0;
  let atLeast = false;
  for (const portion of portions) {
    const one = valueOf(portion, nutrient);
    if (one === null) atLeast = true;
    else value += one;
  }
  return { value, atLeast };
}

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const wholeNumber = (value: number) => whole.format(Math.round(value));
export const totalLabel = ({ value, atLeast }: Total) =>
  `${atLeast ? '≥ ' : ''}${wholeNumber(value)}`;
export const totalSpoken = ({ value, atLeast }: Total, nutrient: Nutrient) =>
  `${atLeast ? 'at least ' : ''}${wholeNumber(value)} ${nutrient === 'calories' ? 'calories' : 'grams'}`;

/** 1500 is "1.5". */
export const quantityLabel = (milli: number) => String(Math.round(milli / 10) / 100);
export const gramsOf = (portion: Pick<FoodPortion, 'quantity_milli' | 'unit_milligrams'>) =>
  portion.unit_milligrams === null
    ? null
    : Math.round((portion.quantity_milli * portion.unit_milligrams) / 1_000_000);

/** "2 eggs", "1.5 cups" or "200 g". */
export function amountLabel(portion: FoodPortion): string {
  if (portion.is_in_grams) return `${wholeNumber(gramsOf(portion)!)} g`;
  return `${quantityLabel(portion.quantity_milli)} ${
    portion.quantity_milli <= 1000 ? portion.unit_name : portion.unit_name_many
  }`;
}

const MOST = 1_000_000;
const clamp = (milli: number) => Math.min(MOST, Math.max(0, Math.round(milli)));
type Counted = { quantityMilli: number; inGrams: boolean; unitMilligrams: number | null };

export const milliForGrams = (grams: number, unitMilligrams: number) =>
  clamp((grams * 1_000_000) / unitMilligrams);

/** One tap on − or +: one unit, or 10 grams. Zero means "take it away". */
export function stepped({ quantityMilli, inGrams, unitMilligrams }: Counted, by: 1 | -1): number {
  if (!inGrams || !unitMilligrams) return clamp(quantityMilli + by * 1000);
  const grams = Math.round((quantityMilli * unitMilligrams) / 1_000_000);
  return milliForGrams(Math.max(0, grams + by * 10), unitMilligrams);
}

export const portionOf = (food: Food, quantityMilli: number, inGrams = false): FoodPortion => ({
  food_reference: food.reference,
  name: food.name,
  picture: food.picture,
  unit_name: food.one,
  unit_name_many: food.many,
  unit_milligrams: food.unitMilligrams,
  nutrients: food.nutrients,
  numbers_from: food.from,
  quantity_milli: quantityMilli,
  is_in_grams: inGrams && food.unitMilligrams !== null,
});

/** The food as it was eaten, with the numbers it had then. */
export const foodFromPortion = (portion: FoodPortion): Food => ({
  reference: portion.food_reference ?? `name:${portion.name}`,
  name: portion.name,
  note: '',
  picture: portion.picture,
  one: portion.unit_name,
  many: portion.unit_name_many,
  unitMilligrams: portion.unit_milligrams,
  nutrients: portion.nutrients,
  from: portion.numbers_from,
  words: [portion.name.toLowerCase()],
});

/** "slice" becomes "slices", and "slice of pizza" becomes "slices of pizza". */
export const plural = (unit: string) => unit.replace(/^(.*?)(?= of |$)/, manyOf);
const manyOf = (unit: string) =>
  /(?:s|x|ch|sh)$/i.test(unit)
    ? `${unit}es`
    : /[^aeiou]y$/i.test(unit)
      ? `${unit.slice(0, -1)}ies`
      : `${unit}s`;
export const foodFromOwn = (own: OwnFood): Food => ({
  reference: `own:${own.id}`,
  name: own.name,
  note: 'My food',
  picture: 'own',
  one: own.unit_name,
  many: plural(own.unit_name).slice(0, 24),
  unitMilligrams: own.unit_milligrams,
  nutrients: own.nutrients,
  from: 'own',
  mine: true,
  words: [own.name.toLowerCase()],
});

/** Reads "1.5" and "1,5". Nothing for anything else, so a typo is never guessed. */
export function readAmount(text: string): number | undefined {
  const clean = text.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(clean)) return undefined;
  const value = Number(clean);
  return value > 0 ? value : undefined;
}

export const portionsOf = (entries: readonly FoodEntry[]) => entries.map((entry) => entry.portion);
