import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];
export type FoodOverview = Schemas['FoodResponse'];
export type FoodEntry = Schemas['FoodEntrySchema'];
export type FoodEntryChange = Schemas['FoodEntryChangeSchema'];
export type FoodPortion = Schemas['FoodPortion'];
export type FoodNutrients = Schemas['FoodNutrients'];
export type FoodSettings = Schemas['FoodSettingsSchema'];
export type OwnFood = Schemas['OwnFoodSchema'];
export type SavedMeal = Schemas['SavedMealSchema'];
export type Meal = FoodEntry['meal'];
export type NumbersFrom = FoodPortion['numbers_from'];
export type Avoided = FoodSettings['avoided'][number];

/** The five numbers, in the order in which they are shown. */
export type Nutrient = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber';

/** One thing that can be eaten, and the numbers of one unit of it. */
export type Food = {
  reference: string;
  name: string;
  note: string;
  picture: string;
  one: string;
  many: string;
  unitMilligrams: number | null;
  nutrients: FoodNutrients;
  from: NumbersFrom;
  /** Packaged foods are listed on their own in the search. */
  packaged?: boolean;
  mine?: boolean;
  /** How people say or write it, in small letters. */
  words: readonly string[];
};

/** A food in the basket, before it is added. */
export type Picked = {
  id: string;
  food: Food;
  quantityMilli: number;
  inGrams: boolean;
  source: FoodEntry['source'];
};
