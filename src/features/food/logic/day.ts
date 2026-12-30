import { clockLabel, timeOf } from '@/features/workout/logic/clock';
import type { FoodEntry, Meal } from '../types';

export const meals = ['breakfast', 'lunch', 'dinner', 'snack'] as const satisfies readonly Meal[];
export const mealNames: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};
const usual: Record<Meal, number> = { breakfast: 480, lunch: 750, dinner: 1140, snack: 960 };

/** The meal that fits a time of day. A tap changes it. */
export function mealAt(minute: number): Meal {
  if (minute >= 240 && minute < 660) return 'breakfast';
  if (minute >= 660 && minute < 900) return 'lunch';
  return minute >= 1020 && minute < 1320 ? 'dinner' : 'snack';
}

/** Now, when that can be true. Otherwise the usual time of this meal. */
export function timeFor(meal: Meal, now: number, isToday: boolean): number {
  if (!isToday) return usual[meal];
  return mealAt(now) === meal || usual[meal] > now ? now : usual[meal];
}
export const minuteLabel = (minute: number) => clockLabel(timeOf(minute));

export const ofDay = (entries: readonly FoodEntry[], date: string) =>
  entries.filter((entry) => entry.local_date === date);
export const ofMeal = (entries: readonly FoodEntry[], meal: Meal) =>
  entries.filter((entry) => entry.meal === meal).sort((a, b) => a.eaten_minute - b.eaten_minute);
