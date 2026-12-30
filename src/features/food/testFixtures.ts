import { addDays } from '@/features/workout/logic/dates';
import { foodFor } from './foods/catalog';
import { portionOf } from './logic/numbers';
import type { FoodEntry, FoodOverview, FoodSettings, Meal } from './types';

/** Example data for tests only. */
export const TODAY = '2027-01-18';
export const YESTERDAY = addDays(TODAY, -1);
export const uuid = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;

export const settingsFixture = (changes: Partial<FoodSettings> = {}): FoodSettings => ({
  calorie_goal: 2000,
  protein_goal_grams: 110,
  fiber_goal_grams: 28,
  are_calories_hidden: false,
  avoided: [],
  favorites: [],
  ...changes,
});
export const portionFixture = (key: string, quantity = 1) =>
  portionOf(foodFor(`pos:${key}`)!, quantity * 1000);
export const entryFixture = (
  id: number,
  key: string,
  meal: Meal = 'breakfast',
  changes: Partial<FoodEntry> & { quantity?: number } = {},
): FoodEntry => {
  const { quantity = 1, ...rest } = changes;
  return {
    id: uuid(id),
    local_date: TODAY,
    meal,
    eaten_minute: 485,
    portion: portionFixture(key, quantity),
    source: 'search',
    note: null,
    ...rest,
  };
};
export const overviewFixture = (changes: Partial<FoodOverview> = {}): FoodOverview => ({
  contract_version: '1.0',
  local_date: TODAY,
  settings: settingsFixture(),
  entries: [],
  own_foods: [],
  saved_meals: [],
  ...changes,
});
