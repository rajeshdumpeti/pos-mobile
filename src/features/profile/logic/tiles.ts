import type { DaylightIconName } from '@/design-system/daylight';
import type { DeletionSummary } from '../types';

export type Tile = { icon: DaylightIconName; big: string; small: string };
const s = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** What will be gone, in numbers. A part without anything in it is not shown. */
export function goneTiles(summary: DeletionSummary | undefined): Tile[] {
  const tiles: Tile[] = [];
  const add = (count: number, icon: DaylightIconName, small: string, big = String(count)) => {
    if (count > 0) tiles.push({ icon, big, small });
  };
  if (summary) {
    const { tasks, workouts, water_days, focus_minutes, reviews, programs } = summary;
    const food = summary.food_days ?? 0;
    const hours = Math.floor(focus_minutes / 60);
    add(tasks, 'check', s(tasks, 'task', 'tasks'));
    add(workouts, 'dumbbell', s(workouts, 'workout', 'workouts'));
    add(water_days, 'drop', s(water_days, 'day of water', 'days of water'));
    add(food, 'meal', s(food, 'day of food', 'days of food'));
    add(focus_minutes, 'clock', 'of focus', hours > 0 ? `${hours} h` : `${focus_minutes} min`);
    add(reviews, 'bars', s(reviews, 'weekly review', 'weekly reviews'));
    add(programs, 'flag', s(programs, 'program', 'programs'));
  }
  tiles.push({ icon: 'user', big: 'You', small: 'name and email' });
  return tiles;
}
