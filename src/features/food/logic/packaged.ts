import type { Food, FoodProduct } from '../types';

/** Fewer letters than this find half the shop. */
export const FEWEST_LETTERS = 3;
export const isWorthAsking = (words: string) =>
  (words.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= FEWEST_LETTERS;

/** A packaged food from the server, with the numbers of its label. */
export const foodFromProduct = (product: FoodProduct): Food => ({
  reference: product.food_reference,
  name: product.name,
  note: `Label from ${product.label_year}`,
  picture: product.picture,
  one: product.unit_name,
  many: product.unit_name_many,
  unitMilligrams: product.unit_milligrams,
  nutrients: product.nutrients,
  from: 'label',
  words: [product.name.toLowerCase()],
});
/** The phone's own list does not have these, so they can't be favorites. Recent has them. */
export const isPackaged = (reference: string) => reference.startsWith('usda:gtin-');
