import { addDays } from '@/features/workout/logic/dates';
import { entryFixture, settingsFixture } from '../testFixtures';
import type { FoodEntry } from '../types';
import { proteinSources, weekProtein, type WeekFood } from './weekFood';

const MONDAY = '2027-01-18';
const dates = Array.from({ length: 7 }, (_, index) => addDays(MONDAY, index));
const on = (id: number, day: number, key = 'egg', quantity = 1): FoodEntry =>
  entryFixture(id, key, 'lunch', { local_date: dates[day]!, quantity });
const week = (entries: FoodEntry[], today = dates[4]!): WeekFood => ({
  dates,
  today,
  settings: settingsFixture(),
  entries,
});

test('the card shows an average only from three days that are over', () => {
  expect(weekProtein(week([]))).toMatchObject({ number: 'Not logged', line: 'yet' });
  expect(weekProtein(week([on(1, 0)]))).toMatchObject({ number: '1 day', line: 'logged' });
  // Today is the third day, and it is not over.
  expect(weekProtein(week([on(1, 0), on(2, 1), on(3, 4, 'egg', 20)])).number).toBe('3 days');
  const three = [on(1, 0, 'egg', 2), on(2, 1, 'egg', 2), on(3, 3, 'egg', 2)];
  const known = weekProtein(week(three));
  expect(known.line).toBe('protein a day');
  expect(weekProtein(week([...three, on(4, 4, 'egg', 20)]))).toEqual(known);
  // A number nobody knows makes the average "at least", never lower in silence.
  const unknown = on(5, 1);
  unknown.portion = {
    ...unknown.portion,
    nutrients: { ...unknown.portion.nutrients, protein_milligrams: null },
  };
  expect(weekProtein(week([...three, unknown])).number).toBe(`≥ ${known.number}`);
});

test('the foods that gave the most protein, each once', () => {
  const found = proteinSources([on(1, 0), on(2, 1, 'chicken-breast', 2), on(3, 2)], 5);
  expect(found.map(({ name, times }) => [name, times])).toEqual([
    [found[0]!.name, 1],
    [on(1, 0).portion.name, 2],
  ]);
  expect(found[0]!.grams).toBeGreaterThan(found[1]!.grams);
  expect(proteinSources([on(1, 0), on(2, 1, 'chicken-breast')], 1)).toHaveLength(1);
});
