import type { Measure, WeightUnit } from '../types';

/**
 * Loads are stored as whole grams, so a record never changes when it is shown in other units.
 * 95 lb is stored as 43,091 g and always reads "95 lb" again.
 */
const GRAMS_PER_POUND = 453.592_37;
export const MAX_LOAD_GRAMS = 500_000;

export function shownLoad(grams: number, unit: WeightUnit): number {
  if (unit === 'kg') return Math.round(grams / 10) / 100;
  return Math.round((grams / GRAMS_PER_POUND) * 4) / 4;
}
export function toGrams(value: number, unit: WeightUnit): number {
  return Math.round(value * (unit === 'kg' ? 1000 : GRAMS_PER_POUND));
}
export const loadLabel = (grams: number, unit: WeightUnit) => `${shownLoad(grams, unit)} ${unit}`;

/** Rounds a load to what can really be put on the bar: whole steps, never below one step. */
export function roundToStep(grams: number, step: number, unit: WeightUnit): number {
  return toGrams(Math.max(step, Math.round(shownLoad(grams, unit) / step) * step), unit);
}

/** The United States, Liberia and Myanmar lift in pounds. Anyone can change it in the plan. */
export function weightUnitFor(locale: string | undefined): WeightUnit {
  return /-(US|LR|MM)\b/i.test(locale ?? '') ? 'lb' : 'kg';
}
export const defaultWeightUnit = () =>
  weightUnitFor(Intl.DateTimeFormat().resolvedOptions().locale);

/** Kilometers for people who lift in kilograms, miles for people who lift in pounds. */
const METERS = { kg: 1000, lb: 1609.344 } as const;
export const distanceUnit = (unit: WeightUnit) => (unit === 'kg' ? 'km' : 'mi');
export const MAX_DISTANCE_METERS = 300_000;
export const shownDistance = (meters: number, unit: WeightUnit) =>
  Math.round((meters / METERS[unit]) * 100) / 100;
export const toMeters = (value: number, unit: WeightUnit) => Math.round(value * METERS[unit]);
export const distanceLabel = (meters: number, unit: WeightUnit) =>
  `${shownDistance(meters, unit)} ${distanceUnit(unit)}`;

const unitWords: Record<Measure, [string, string]> = {
  load_reps: ['rep', 'reps'],
  reps: ['rep', 'reps'],
  seconds: ['sec', 'sec'],
  minutes: ['min', 'min'],
  steps: ['step', 'steps'],
};
export const amountWord = (measure: Measure, amount = 2) =>
  unitWords[measure][amount === 1 ? 0 : 1];
/** Only steps get big enough to need "6,000". */
export const amountText = (measure: Measure, amount: number) =>
  measure === 'steps' ? amount.toLocaleString('en-US') : String(amount);
/** "12 reps", "30 sec", "15 min", "6,000 steps". */
export const amountLabel = (measure: Measure, amount: number) =>
  `${amountText(measure, amount)} ${amountWord(measure, amount)}`;
/** What a screen reader says: "seconds" and "minutes" in full. */
export function amountSpoken(measure: Measure, amount: number): string {
  if (measure === 'seconds') return `${amount} ${amount === 1 ? 'second' : 'seconds'}`;
  if (measure === 'minutes') return `${amount} ${amount === 1 ? 'minute' : 'minutes'}`;
  return amountLabel(measure, amount);
}

/** The same limits as the server. */
export const AMOUNT_LIMITS: Record<Measure, number> = {
  load_reps: 1000,
  reps: 1000,
  seconds: 3600,
  minutes: 1440,
  steps: 30_000,
};
/** Done in one go: a ride, a run or a walk. The others are done in sets with a rest between them. */
export const isOneGo = (measure: Measure) => measure === 'minutes' || measure === 'steps';
/** How much one tap on + changes. */
export const AMOUNT_STEPS: Record<Measure, number> = {
  load_reps: 1,
  reps: 1,
  seconds: 5,
  minutes: 5,
  steps: 500,
};
/** A size to begin with, for an exercise nobody sized yet. */
export const FIRST_AMOUNTS: Record<Measure, number> = {
  load_reps: 10,
  reps: 10,
  seconds: 30,
  minutes: 15,
  steps: 5000,
};
