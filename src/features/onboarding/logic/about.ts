import { clockLabel, timeOf } from '@/features/workout/logic/clock';
import { weightUnitFor } from '@/features/workout/logic/units';
import type { AboutYou, ActivityLevel, AppPart, MainGoal, UnitSystem } from '../types';

const MM_PER_INCH = 25.4;
const GRAMS_PER_POUND = 453.592_37;

/** A slider: what it shows, where it starts when nobody answered, and its two ends. */
export type Scale = { min: number; max: number; step: number; start: number };

/** Whole centimeters or inches, kilograms or pounds. The server keeps millimeters and grams. */
export const heightScale: Record<UnitSystem, Scale> = {
  metric: { min: 120, max: 220, step: 1, start: 170 },
  imperial: { min: 48, max: 86, step: 1, start: 67 },
};
export const weightScale: Record<UnitSystem, Scale> = {
  metric: { min: 35, max: 200, step: 1, start: 70 },
  imperial: { min: 77, max: 440, step: 1, start: 154 },
};
export const ageScale: Scale = { min: 18, max: 90, step: 1, start: 30 };

export const heightFrom = (millimeters: number, unit: UnitSystem) =>
  Math.round(millimeters / (unit === 'metric' ? 10 : MM_PER_INCH));
export const heightTo = (value: number, unit: UnitSystem) =>
  Math.round(value * (unit === 'metric' ? 10 : MM_PER_INCH));
export const weightFrom = (grams: number, unit: UnitSystem) =>
  Math.round(grams / (unit === 'metric' ? 1000 : GRAMS_PER_POUND));
export const weightTo = (value: number, unit: UnitSystem) =>
  Math.round(value * (unit === 'metric' ? 1000 : GRAMS_PER_POUND));

export const heightLabel = (value: number, unit: UnitSystem) =>
  unit === 'metric' ? `${value} cm` : `${Math.floor(value / 12)} ft ${value % 12} in`;
export const weightLabel = (value: number, unit: UnitSystem) =>
  `${value} ${unit === 'metric' ? 'kg' : 'lb'}`;

/** The year is kept, not the age, so it stays right next year. */
export const ageFrom = (birthYear: number, now: Date) => now.getFullYear() - birthYear;
export const birthYearFor = (age: number, now: Date) => now.getFullYear() - age;

/** Minutes after midnight. Both sliders cover a whole day, because some people work at night. */
export const wakeScale: Scale = { min: 0, max: 1410, step: 30, start: 420 };
export const sleepScale: Scale = { min: 720, max: 2130, step: 30, start: 1380 };
export const DAY = 1440;
/** The sleep slider runs from noon to noon, so midnight is in its middle. */
export const sleepOnSlider = (minute: number) => (minute < 720 ? minute + DAY : minute);
export const minuteLabel = (minute: number) => clockLabel(timeOf(minute % DAY));

/** True for a time between going to sleep and waking up. */
export function isAsleep(minute: number, wake: number, sleep: number): boolean {
  if (wake === sleep) return false;
  return sleep < wake ? minute >= sleep && minute < wake : minute >= sleep || minute < wake;
}

export const unitSystemFor = (locale: string | undefined): UnitSystem =>
  weightUnitFor(locale) === 'lb' ? 'imperial' : 'metric';
export const defaultUnitSystem = () =>
  unitSystemFor(Intl.DateTimeFormat().resolvedOptions().locale);

export const partWords = {
  day: { label: 'My day', line: 'To-dos and plans', icon: 'list', tone: 'accent' },
  workout: { label: 'Workout', line: 'Plan and history', icon: 'dumbbell', tone: 'accent' },
  water: { label: 'Water', line: 'Eight glasses a day', icon: 'drop', tone: 'success' },
  focus: { label: 'Focus', line: 'A timer, phone away', icon: 'clock', tone: 'dusk' },
  goals: { label: 'Goals', line: 'Small steps every week', icon: 'target', tone: 'success' },
  food: { label: 'Food', line: 'Say what you ate', icon: 'meal', tone: 'success' },
} as const satisfies Record<AppPart, { label: string; line: string; icon: string; tone: string }>;

export const goalWords = {
  lose_weight: { label: 'Lose weight', icon: 'scale' },
  build_muscle: { label: 'Build muscle', icon: 'dumbbell' },
  stay_fit: { label: 'Stay fit and healthy', icon: 'heart' },
  get_more_done: { label: 'Get more done, less stress', icon: 'checkCircle' },
} as const satisfies Record<MainGoal, { label: string; icon: string }>;
export const mainGoals = Object.keys(goalWords) as MainGoal[];

export const activityWords: Record<ActivityLevel, string> = {
  low: 'I mostly sit',
  medium: 'I move a bit',
  high: 'I train often',
};
export const activityLevels = Object.keys(activityWords) as ActivityLevel[];

/** "5 ft 7 in, 154 lb, 30", or nothing. */
export function bodyLine(about: Partial<AboutYou>, unit: UnitSystem, now: Date): string {
  const { height_mm: height, weight_grams: weight, birth_year: year } = about;
  return [
    height == null ? '' : heightLabel(heightFrom(height, unit), unit),
    weight == null ? '' : weightLabel(weightFrom(weight, unit), unit),
    year == null ? '' : `${ageFrom(year, now)} years`,
  ]
    .filter(Boolean)
    .join(', ');
}
export const hoursLine = ({ wake_minute: wake, sleep_minute: sleep }: Partial<AboutYou>) =>
  wake == null || sleep == null ? '' : `${minuteLabel(wake)} to ${minuteLabel(sleep)}`;
