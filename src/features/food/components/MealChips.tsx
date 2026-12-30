import { SegmentedControl } from '@/design-system/daylight';
import { mealNames, meals } from '../logic/day';
import type { Meal } from '../types';

const options = meals.map((key) => ({ key, label: mealNames[key] }));

export function MealChips({ meal, onMeal }: { meal: Meal; onMeal: (meal: Meal) => void }) {
  return <SegmentedControl options={options} selectedKey={meal} onSelect={onMeal} />;
}
