import { allFoods, everyday, foodFor } from '../foods/catalog';
import { pictures } from '../components/art';
import {
  entryFixture,
  overviewFixture,
  portionFixture,
  settingsFixture,
  TODAY,
  uuid,
  YESTERDAY,
} from '../testFixtures';
import type { FoodPortion } from '../types';
import { requireOverview } from '../data/validation';
import { foodCoach } from './coach';
import { mealAt, timeFor } from './day';
import { goalProblem, suggestProtein } from './goals';
import {
  amountLabel,
  foodFromOwn,
  milliForGrams,
  portionOf,
  readAmount,
  stepped,
  totalLabel,
  totalOf,
  valueOf,
} from './numbers';
import { piecesOf, wedge } from './plate';
import { recentFoods } from './recent';
import { foodToday } from './today';
import { understandFood, wordsFor } from './say';
import { indexOf, searchFoods } from './search';
import { addToWaiting, deleteInWaiting, withWaiting } from './waiting';
import { averageLine, knownTotals } from './week';

describe('the food list', () => {
  const all = [...everyday, ...allFoods()];
  test('every food has its own reference, a picture and words, and the server accepts it', () => {
    expect(everyday.length).toBeGreaterThan(250);
    expect(all.length).toBeGreaterThan(4500);
    expect(new Set(all.map((food) => food.reference)).size).toBe(all.length);
    for (const food of all) {
      if (!pictures.includes(food.picture)) throw new Error(`${food.name}: ${food.picture}`);
      if (food.many.length > 24) throw new Error(`${food.name}: ${food.many}`);
    }
    const entries = all.map((food, index) => ({
      ...entryFixture(index, 'egg'),
      portion: portionOf(food, 1000),
    }));
    expect(requireOverview(overviewFixture({ entries })).entries).toHaveLength(all.length);
  });
  test('the energy of every food fits its protein, carbs and fat', () => {
    // Most of the energy of a drink with alcohol is the alcohol, and a food can hold some too.
    const wrong = all.filter((food) => {
      const [kcal, protein, carbs, fat] = (['calories', 'protein', 'carbs', 'fat'] as const).map(
        (one) => valueOf({ nutrients: food.nutrients, quantity_milli: 1000 }, one)!,
      );
      const from = protein! * 4 + carbs! * 4 + fat! * 9;
      return from > kcal! * 1.35 + 40;
    });
    // Almost half of bran is fiber, which gives little energy.
    expect(wrong.map((food) => food.name)).toEqual(['Wheat bran']);
  });
  test('everyday foods keep the official numbers', () => {
    const numbers = (key: string) =>
      (['calories', 'protein', 'carbs', 'fat', 'fiber'] as const).map((one) =>
        Math.round(valueOf(portionFixture(key), one)!),
      );
    expect(numbers('egg')).toEqual([72, 6, 0, 5, 0]);
    expect(numbers('banana')).toEqual([122, 1, 29, 0, 2]);
    expect(numbers('roti')).toEqual([120, 3, 18, 4, 4]);
    expect(foodFor('pos:roti')!.from).toBe('list');
    expect(foodFor('pos:chole')!.from).toBe('estimate');
  });
});

describe('numbers', () => {
  test('counts units and grams', () => {
    const two = portionFixture('egg', 2);
    expect(amountLabel(two)).toMatch(/^2 /);
    const egg = foodFor('pos:egg')!;
    const grams = {
      ...two,
      quantity_milli: milliForGrams(100, egg.unitMilligrams!),
      is_in_grams: true,
    };
    expect(amountLabel(grams)).toBe('100 g');
    expect(valueOf(two, 'protein')).toBeCloseTo((egg.nutrients.protein_milligrams! * 2) / 1000);
  });
  test('one unknown number makes the total "at least"', () => {
    const unknown: FoodPortion = {
      ...portionFixture('egg'),
      nutrients: { ...portionFixture('egg').nutrients, fiber_milligrams: null },
    };
    expect(totalLabel(totalOf([unknown, portionFixture('apple')], 'fiber'))).toMatch(/^≥ \d/);
    expect(totalLabel(totalOf([portionFixture('apple')], 'fiber'))).not.toContain('≥');
  });
  test('steps by one unit or ten grams, down to nothing and never past the limit', () => {
    const unit = { quantityMilli: 1500, inGrams: false, unitMilligrams: 50_000 };
    expect(stepped(unit, 1)).toBe(2500);
    expect(stepped(unit, -1)).toBe(500);
    expect(stepped({ ...unit, quantityMilli: 500 }, -1)).toBe(0);
    expect(stepped({ ...unit, inGrams: true }, 1)).toBe(1700);
    expect(stepped({ ...unit, quantityMilli: 1_000_000 }, 1)).toBe(1_000_000);
  });
  test.each([
    ['1.5', 1.5],
    ['1,5', 1.5],
    ['0', undefined],
    ['', undefined],
    ['two', undefined],
    ['1.2.3', undefined],
  ])('reads "%s"', (text, value) => expect(readAmount(text)).toBe(value));
});

describe('goals', () => {
  test('protects against dangerous goals', () => {
    expect(goalProblem('calories', '900')).toContain('doctor');
    expect(goalProblem('calories', '1,200')).toBeUndefined();
    expect(goalProblem('calories', '')).toBe('Please set your calorie goal.');
    expect(goalProblem('protein', '301')).toContain('300 g or less');
    expect(goalProblem('fiber', 'abc')).toBe('Please use a whole number.');
  });
  test('suggests protein from the weight, and never too much', () => {
    expect(suggestProtein(undefined)).toBeUndefined();
    expect(suggestProtein({ weight_grams: 70_000 })).toBe(80);
    expect(suggestProtein({ weight_grams: 70_000, main_goal: 'build_muscle' })).toBe(110);
    // 150 kg at 1.70 m counts as 72 kg.
    expect(suggestProtein({ weight_grams: 150_000, height_mm: 1700 })).toBe(90);
    expect(suggestProtein({ weight_grams: 150_000, main_goal: 'lose_weight' })).toBe(160);
  });
});

test('knows the meal and the usual time', () => {
  expect([300, 700, 960, 1100, 1400].map(mealAt)).toEqual([
    'breakfast',
    'lunch',
    'snack',
    'dinner',
    'snack',
  ]);
  expect(timeFor('breakfast', 500, true)).toBe(500);
  expect(timeFor('breakfast', 900, true)).toBe(480);
  // Dinner is not eaten in the future.
  expect(timeFor('dinner', 900, true)).toBe(900);
  expect(timeFor('dinner', 900, false)).toBe(1140);
});

describe('search', () => {
  const index = indexOf([...everyday, ...allFoods()]);
  const names = (text: string) => searchFoods(index, text).map((food) => food.name);
  test('finds American food by its usual words, the best first', () => {
    expect(names('egg')[0]).toBe('Egg');
    expect(names('burger')[0]).toBe('Cheeseburger');
    expect(names('big mac')[0]).toMatch(/^Big Mac/);
    expect(names('dosa')[0]).toBe('Dosa');
    expect(names('chicken')[0]).toBe('Chicken breast');
    expect(names('banana').length).toBeGreaterThan(5);
    expect(names('app')[0]).toBe('Apple');
  });
  test('finds nothing for nothing and for nonsense', () => {
    expect(names('  ')).toEqual([]);
    expect(names('xqzt')).toEqual([]);
    expect(names('fries')[0]).toBe('French fries');
    expect(names('fries').some((name) => /fried egg/i.test(name))).toBe(false);
    expect(names('eggs')).toContain('Egg');
  });
});

describe('a spoken meal', () => {
  const words = wordsFor(everyday);
  const said = (text: string) => {
    const { foods, meal, unknown } = understandFood(text, words);
    return {
      foods: foods.map(
        (one) =>
          amountLabel(portionOf(one.food, one.quantityMilli, one.inGrams)).split(' ')[0] +
          ' ' +
          one.food.name,
      ),
      meal,
      unknown,
    };
  };
  test('understands amounts, units and the meal', () => {
    expect(said('Two eggs, whole wheat toast and coffee with milk for breakfast')).toMatchObject({
      foods: ['2 Egg', '1 Whole wheat toast', expect.stringContaining('Coffee')],
      meal: 'breakfast',
      unknown: [],
    });
    expect(said('200 grams of chicken with rice and broccoli').foods[0]).toBe('200 Chicken breast');
    expect(said('two slices of pepperoni pizza').foods).toEqual(['2 Pepperoni pizza']);
    expect(said('one and a half bananas').foods).toEqual(['1.5 Banana']);
    expect(said('I had half an avocado').foods).toEqual(['1 Avocado']);
  });
  test('the longest name wins', () => {
    expect(said('sweet potato').foods).toEqual(['1 Sweet potato']);
  });
  test('gives back what it does not know instead of dropping it', () => {
    expect(said('an egg and dragonfruit')).toMatchObject({
      foods: ['1 Egg'],
      unknown: ['dragonfruit'],
    });
    expect(said('nothing special').foods).toEqual([]);
  });
});

describe('the coach', () => {
  const ask = (changes: Partial<Parameters<typeof foodCoach>[0]> = {}) =>
    foodCoach({
      entries: [entryFixture(1, 'egg', 'breakfast', { quantity: 2 })],
      settings: settingsFixture(),
      minute: 13 * 60,
      isToday: true,
      ...changes,
    });
  test('says what is left with two ideas and never suggests what was eaten', () => {
    const coach = ask();
    expect(coach.line).toMatch(/g (protein|fiber) to go\. This would help:/);
    expect(coach.ideas).toHaveLength(2);
    expect(coach.why).toContain('not a diet plan');
  });
  test('respects what is not eaten', () => {
    const settings = settingsFixture({
      fiber_goal_grams: 5,
      avoided: ['meat', 'fish', 'dairy', 'eggs'],
    });
    const { ideas, about } = ask({ settings, entries: [entryFixture(1, 'apple')] });
    expect(about).toBe('protein');
    expect(ideas.map((food) => food.name).sort()).toEqual(['Lentils', 'Tofu']);
  });
  test('late in the day it asks nobody to eat more', () => {
    for (const minute of [21 * 60, 23 * 60, 60])
      expect(ask({ minute })).toMatchObject({ ideas: [], line: expect.stringContaining('fine') });
  });
  test('an empty day is unknown, never zero', () => {
    expect(ask({ entries: [] }).line).toContain('I don’t know');
    expect(ask({ entries: [], isToday: false }).line).toContain('I don’t know about this day');
    expect(ask({ entries: [], minute: 480 }).line).toContain('breakfast');
  });
  test('is happy when both goals are there', () => {
    const settings = settingsFixture({ protein_goal_grams: 20, fiber_goal_grams: 5 });
    const entries = [entryFixture(1, 'chicken-breast'), entryFixture(2, 'black-beans')];
    expect(ask({ settings, entries })).toMatchObject({
      ideas: [],
      line: expect.stringContaining('Nice day'),
    });
  });
});

describe('food on Today', () => {
  const ask = (
    entries: ReturnType<typeof entryFixture>[],
    minute: number,
    avoided: 'meat'[] = [],
  ) => foodToday({ entries, settings: settingsFixture({ avoided }), today: TODAY, minute });
  const chicken = entryFixture(9, 'chicken-breast', 'dinner', { local_date: YESTERDAY });
  test('suggests what this person ate lately', () => {
    const { left, line } = ask([entryFixture(1, 'greek-yogurt', 'lunch'), chicken], 1000);
    expect(line).toBe('25 of 110 g protein');
    expect(left).toEqual({ grams: 85, idea: 'Chicken breast, like the other day, has 36 g.' });
  });
  test('with something avoided it only uses ideas that POS knows', () => {
    const { left } = ask([entryFixture(1, 'greek-yogurt', 'lunch'), chicken], 1000, ['meat']);
    expect(left!.idea).toMatch(/^Salmon has/);
  });
  test('asks about lunch only when this person logs food and nothing is there', () => {
    expect(ask([chicken], 870).isLunchOpen).toBe(true);
    expect(ask([chicken], 869).isLunchOpen).toBe(false);
    expect(ask([], 900).isLunchOpen).toBe(false);
    expect(ask([chicken, entryFixture(1, 'egg', 'lunch')], 900).isLunchOpen).toBe(false);
    expect(ask([chicken, entryFixture(1, 'egg', 'breakfast')], 900).isLunchOpen).toBe(true);
  });
  test('an empty day says so, and nothing is left over', () => {
    expect(ask([chicken], 1000)).toMatchObject({ line: 'Nothing logged yet', left: undefined });
  });
});

test('a plate is full at the goal, and foods without a value are no piece', () => {
  const slices = [
    { id: 'a', picture: 'egg', value: 30 },
    { id: 'b', picture: 'veg', value: 0 },
    { id: 'c', picture: 'rice', value: 30 },
  ];
  expect(piecesOf(slices, 120).map(({ from, to }) => [from, to])).toEqual([
    [0, 0.25],
    [0.25, 0.5],
  ]);
  expect(piecesOf(slices, 40).at(-1)!.to).toBe(1);
  expect(piecesOf(slices).at(-1)!.to).toBe(1);
  expect(piecesOf([], 100)).toEqual([]);
  expect(wedge(0, 1, 46)).toContain('0 1 1');
});

test('a day without food is unknown in the week and not part of the average', () => {
  const totals = knownTotals(
    [YESTERDAY, TODAY],
    [entryFixture(1, 'egg', 'lunch', { quantity: 2 })],
    'protein',
  );
  expect(totals[0]).toBeUndefined();
  expect(averageLine(totals.slice(0, 1), 'g')).toContain('after your first day');
  expect(averageLine([undefined, { value: 90, atLeast: false }], 'g')).toBe(
    'Average 90 g from 1 known day before today',
  );
});

test('recent foods: this meal first, each once, with the last amount', () => {
  const own = {
    id: uuid(99),
    name: 'Mom’s soup',
    unit_name: 'bowl',
    unit_milligrams: null,
    nutrients: portionFixture('egg').nutrients,
  };
  const soup = portionOf(foodFromOwn(own), 1000);
  const recent = recentFoods(
    [
      entryFixture(1, 'egg', 'breakfast', { quantity: 3 }),
      entryFixture(2, 'apple', 'lunch'),
      entryFixture(3, 'egg', 'breakfast', { quantity: 2, local_date: YESTERDAY }),
      { ...entryFixture(4, 'egg', 'lunch', { local_date: YESTERDAY }), portion: soup },
    ],
    'lunch',
    [own],
  );
  expect(recent.map((one) => [one.food.name, one.quantityMilli])).toEqual([
    ['Apple', 1000],
    ['Mom’s soup', 1000],
    ['Egg', 3000],
  ]);
  expect(recent[1]!.food.mine).toBe(true);
});

test('what waits on the phone is on top of what the server knows', () => {
  const saved = [entryFixture(1, 'egg'), entryFixture(2, 'apple')];
  let waiting = addToWaiting({ entries: [], deleted: [] }, [entryFixture(3, 'banana')], true);
  waiting = addToWaiting(waiting, [entryFixture(1, 'egg', 'lunch')], false);
  waiting = deleteInWaiting(waiting, uuid(2));
  expect(withWaiting(saved, waiting).map((one) => [one.id, one.meal])).toEqual([
    [uuid(1), 'lunch'],
    [uuid(3), 'breakfast'],
  ]);
  // Changed before it was ever sent: still new for the server.
  waiting = addToWaiting(waiting, [entryFixture(3, 'banana', 'snack')], false);
  expect(waiting.entries.find((one) => one.entry.id === uuid(3))!.isNew).toBe(true);
});
