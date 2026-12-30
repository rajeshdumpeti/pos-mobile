import type { AboutYou } from '@/features/onboarding/types';

/** The same limits as on the server. */
export const goalRules = {
  calories: { min: 1200, max: 6000, name: 'calorie', unit: 'kcal' },
  protein: { min: 20, max: 300, name: 'protein', unit: 'g' },
  fiber: { min: 5, max: 80, name: 'fiber', unit: 'g' },
} as const;
export type GoalKey = keyof typeof goalRules;
export const goalKeys = ['calories', 'protein', 'fiber'] as const satisfies readonly GoalKey[];

/** On every US food label: the example day, and the daily value for fiber. */
export const LABEL_CALORIES = 2000;
export const LABEL_FIBER = 28;

/** What is wrong with a typed goal, in kind words. Nothing when it is fine. */
export function goalProblem(key: GoalKey, text: string): string | undefined {
  const { min, max, name, unit } = goalRules[key];
  if (!text.trim()) return `Please set your ${name} goal.`;
  const value = readGoal(text);
  if (value === undefined) return 'Please use a whole number.';
  if (value < min)
    return key === 'calories'
      ? 'POS does not take goals under 1,200 kcal. Please talk to a doctor or dietitian first.'
      : `Please enter at least ${min} ${unit}.`;
  return value > max ? `Please enter ${max.toLocaleString('en-US')} ${unit} or less.` : undefined;
}
export function readGoal(text: string): number | undefined {
  const clean = text.replace(/[\s,]/g, '');
  return /^\d{1,5}$/.test(clean) ? Number(clean) : undefined;
}

/**
 * A general estimate: 1.2 g protein for each kg, or 1.6 g to lose weight or build muscle (Dietary
 * Guidelines 2025 to 2030; Morton 2018). For a very high weight it uses the weight at a BMI of 25
 * for this height, because more body fat does not need more protein. Never above 160 g.
 * A dietitian has to check this rule before the App Store.
 */
export function suggestProtein(about: Partial<AboutYou> | undefined): number | undefined {
  if (!about?.weight_grams) return undefined;
  let kilograms = about.weight_grams / 1000;
  if (about.height_mm) {
    const square = (about.height_mm / 1000) ** 2;
    if (kilograms / square > 30) kilograms = 25 * square;
  }
  const more = about.main_goal === 'lose_weight' || about.main_goal === 'build_muscle';
  const grams = Math.round((kilograms * (more ? 1.6 : 1.2)) / 10) * 10;
  return Math.min(160, Math.max(goalRules.protein.min, grams));
}
