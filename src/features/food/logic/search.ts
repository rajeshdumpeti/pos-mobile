import type { Food } from '../types';

/** The best match first: it starts with the words, then a word in it does, then all words are in it. */
export function searchFoods(foods: readonly Food[], text: string): Food[] {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return [];
  const parts = wanted.split(/\s+/);
  /** "eggs" finds "egg", and "fries" does not find "fried". */
  const fits = (part: string, word: string) =>
    word.startsWith(part) || word.replace(/s$/, '') === part.replace(/s$/, '');
  const rank = (food: Food) => {
    let best = 0;
    for (const words of food.words) {
      if (words === wanted) return 4;
      if (words.startsWith(wanted)) best = Math.max(best, 3);
      else if (words.split(/[\s,&-]+/).some((word) => word.startsWith(wanted)))
        best = Math.max(best, 2);
      else if (
        parts.every((part) =>
          `${words} ${food.note}`
            .toLowerCase()
            .split(/[\s,&-]+/)
            .some((word) => fits(part, word)),
        )
      )
        best = Math.max(best, 1);
    }
    return best;
  };
  return foods
    .map((food, index) => ({ food, index, rank: rank(food) }))
    .filter((one) => one.rank > 0)
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map((one) => one.food);
}
