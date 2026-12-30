import type { Food } from '../types';

const split = (text: string) => text.split(/[\s,&()-]+/).filter(Boolean);
/** "eggs" finds "egg", and "fries" does not find "fried". */
const fits = (part: string, word: string) =>
  word.startsWith(part) || (part.length > 3 && word === part.replace(/s$/, ''));

/** Everything that can be searched, prepared once, so typing stays fast with thousands of foods. */
export type SearchIndex = readonly {
  food: Food;
  ways: readonly { all: string; words: string[] }[];
}[];
export const indexOf = (foods: readonly Food[]): SearchIndex =>
  foods.map((food) => ({
    food,
    ways: food.words.map((all) => ({
      all,
      words: split(food.note ? `${all} ${food.note.toLowerCase()}` : all),
    })),
  }));

/**
 * The best match first: exactly this, then it starts with the words, then all words are in it. At
 * the same rank everyday foods and your own come first, then the shorter name.
 */
export function searchFoods(index: SearchIndex, text: string, most = 60): Food[] {
  const wanted = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!wanted) return [];
  const parts = split(wanted);
  if (!parts.length) return [];
  const ranks: Food[][] = [[], [], []];
  for (const { food, ways } of index) {
    let best = 3;
    for (const { all, words } of ways) {
      if (all === wanted) best = 0;
      else if (best > 1 && all.startsWith(wanted)) best = 1;
      else if (best > 2 && parts.every((part) => words.some((word) => fits(part, word)))) best = 2;
    }
    ranks[best]?.push(food);
  }
  const late = (food: Food) => (food.reference.startsWith('usda:') ? 1000 : 0) + food.name.length;
  return ranks.flatMap((foods) => foods.sort((a, b) => late(a) - late(b))).slice(0, most);
}
