import { z } from 'zod';
import { ApiError } from '@/api';
import type {
  FoodEntry,
  FoodOverview,
  FoodPortion,
  FoodProduct,
  FoodSettings,
  OwnFood,
  SavedMeal,
} from '../types';

const whole = z.number().int().min(0);
const known = whole.nullable();
const reference = z.string().regex(/^(usda|pos|own):[a-z0-9_-]{1,64}$/);
const name = z.string().min(1).max(80);
const nutrients = z.object({
  energy_calories: known,
  protein_milligrams: known,
  carbs_milligrams: known,
  fat_milligrams: known,
  fiber_milligrams: known,
});
const portion: z.ZodType<FoodPortion> = z.object({
  food_reference: reference.nullable(),
  name,
  picture: z.string().max(16),
  unit_name: z.string().min(1).max(24),
  unit_name_many: z.string().min(1).max(24),
  unit_milligrams: whole.min(1).nullable(),
  nutrients,
  numbers_from: z.enum(['list', 'estimate', 'label', 'own']),
  quantity_milli: whole.min(1),
  is_in_grams: z.boolean(),
});
export const entrySchema: z.ZodType<FoodEntry> = z.object({
  id: z.uuid(),
  local_date: z.iso.date(),
  meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  eaten_minute: whole.max(1439),
  portion,
  source: z.enum(['search', 'voice', 'again']),
  note: z.string().max(120).nullable(),
});
const settings: z.ZodType<FoodSettings> = z.object({
  calorie_goal: whole,
  protein_goal_grams: whole.min(1),
  fiber_goal_grams: whole.min(1),
  are_calories_hidden: z.boolean(),
  avoided: z.array(z.enum(['meat', 'beef', 'pork', 'fish', 'eggs', 'dairy', 'nuts', 'gluten'])),
  favorites: z.array(reference),
});
const ownFood: z.ZodType<OwnFood> = z.object({
  id: z.uuid(),
  name,
  unit_name: z.string().min(1).max(24),
  unit_milligrams: whole.min(1).nullable(),
  nutrients,
});
const savedMeal: z.ZodType<SavedMeal> = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(40),
  items: z.array(portion).min(1),
});
const overview: z.ZodType<FoodOverview> = z.object({
  contract_version: z.literal('1.0'),
  local_date: z.iso.date(),
  settings: settings.nullable(),
  entries: z.array(entrySchema),
  own_foods: z.array(ownFood),
  saved_meals: z.array(savedMeal),
});
const entries = z.object({ contract_version: z.literal('1.0'), entries: z.array(entrySchema) });

const products: z.ZodType<{ products: FoodProduct[] }> = z.object({
  contract_version: z.literal('1.0'),
  products: z.array(
    z.object({
      food_reference: reference,
      name,
      picture: z.string().max(16),
      unit_name: z.string().min(1).max(24),
      unit_name_many: z.string().min(1).max(24),
      unit_milligrams: whole.min(1).nullable(),
      nutrients,
      label_year: whole.min(2000).max(2100),
    }),
  ),
});

/** Anything unexpected is an error, never a wrong number on the screen. */
function require<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ApiError('unexpected', 'Unexpected Food response.');
  return result.data;
}
export const requireOverview = (value: unknown) => require(overview, value);
export const requireEntries = (value: unknown) => require(entries, value).entries;
export const requireProducts = (value: unknown) => require(products, value).products;
export const requireSettings = (value: unknown) => require(settings, value);
export const requireOwnFood = (value: unknown) => require(ownFood, value);
export const requireSavedMeal = (value: unknown) => require(savedMeal, value);
