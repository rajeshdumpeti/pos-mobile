import type { Food, Meal } from '../types';
import { meals } from './day';
import { milliForGrams } from './numbers';

/**
 * What a sentence about food means. Fixed rules on the phone, no AI, nothing kept. Words it does not
 * know come back, so POS can ask instead of guessing or leaving something out silently.
 */
export type SaidFood = { food: Food; quantityMilli: number; inGrams: boolean };
export type SaidMeal = { foods: SaidFood[]; meal?: Meal; unknown: string[] };

const numbers: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  half: 0.5,
};
const NUMBER = `\\d+(?:\\.\\d+)?|${Object.keys(numbers).join('|')}`;
const UNIT =
  '(?:(?:big|large|small|medium) )?(?:(?:cups?|slices?|bowls?|pieces?|glass|glasses|cans?|tablespoons?|handfuls?|servings?|scoops?|bottles?|sticks?|squares?|plates?) )?(?:of )?';
const beforeGrams = new RegExp(`(?:^| )(\\d+(?:\\.\\d+)?) ?(?:g|gram|grams) (?:of )?$`);
const beforeCount = new RegExp(`(?:^| )(${NUMBER}) (and a half )?(?:an? )?${UNIT}$`);
/** Said around food, and never food. */
const quiet = new Set(
  (
    'i had have ate eat eaten eating for my the a an of and with plus then also just some today this ' +
    'morning evening afternoon breakfast lunch dinner snack at in on am pm about it was to drank drink ' +
    'please so very got only little bit was were because but home office there no not really good me we ' +
    'one two three four five six seven eight nine ten twelve half g gram grams cup cups slice slices ' +
    'bowl bowls piece pieces glass glasses can cans big large small medium as well too my on top after before gym work working'
  ).split(' '),
);

const plain = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^\w\s&%.]|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
/** A place that was understood already. Nothing reads across it. */
const TAKEN = '~';

type Entry = [words: string, food: Food];
/** Every way to say a food, the longest first: "sweet potato" before "potato". */
export function wordsFor(foods: readonly Food[]): Entry[] {
  return foods
    .flatMap((food) =>
      food.words.flatMap((words): Entry[] => {
        const clean = plain(words).trim();
        return clean.endsWith('s')
          ? [[clean, food]]
          : [
              [clean, food],
              [`${clean}s`, food],
            ];
      }),
    )
    .sort((a, b) => b[0].length - a[0].length);
}

export function understandFood(text: string, words: readonly Entry[]): SaidMeal {
  let rest = plain(text);
  const meal = meals.find((one) => rest.includes(` ${one} `));
  const found: { at: number; said: SaidFood }[] = [];
  for (const [name, food] of words) {
    for (let at = rest.indexOf(` ${name} `); at >= 0; at = rest.indexOf(` ${name} `)) {
      const before = rest.slice(0, at + 1);
      const grams = food.unitMilligrams ? beforeGrams.exec(before) : null;
      const count = grams ? null : beforeCount.exec(before);
      const start = grams ? at + 1 - grams[0].length : count ? at + 1 - count[0].length : at;
      const quantityMilli = grams
        ? milliForGrams(Number(grams[1]), food.unitMilligrams!)
        : Math.round(
            1000 *
              ((count ? (numbers[count[1]!] ?? Number(count[1])) : 1) + (count?.[2] ? 0.5 : 0)),
          );
      found.push({ at: start, said: { food, quantityMilli, inGrams: Boolean(grams) } });
      const end = at + 1 + name.length;
      rest = `${rest.slice(0, start)} ${TAKEN.repeat(Math.max(1, end - start - 1))} ${rest.slice(end + 1)}`;
    }
  }
  const unknown = rest
    .split(/ (?:and|with|plus)(?= )|~+|,/)
    .map((part) =>
      part
        .split(' ')
        .filter((word) => word && !quiet.has(word) && !/^[\d.]+$/.test(word))
        .join(' '),
    )
    .filter((part) => part.length > 2);
  return {
    foods: found
      .sort((a, b) => a.at - b.at)
      .map((one) => one.said)
      .filter((one) => one.quantityMilli > 0 && one.quantityMilli <= 1_000_000),
    ...(meal ? { meal } : {}),
    unknown: [...new Set(unknown)],
  };
}
