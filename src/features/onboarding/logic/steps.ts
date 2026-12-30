import type { AppPart } from '../types';

/**
 * Every page of onboarding. A new one, for example Apple Health, is one name here, one place in
 * `flowFor` and one page in `OnboardingScreen`. The server keeps the names that are finished, so a
 * new page never moves anybody to a wrong place.
 */
export type StepId =
  | 'welcome'
  | 'use'
  | 'today'
  | 'plan'
  | 'voice'
  | 'life'
  | 'review'
  | 'body'
  | 'goal'
  | 'food'
  | 'hours'
  | 'reminders'
  | 'ready';

export type Features = Record<
  'voice' | 'workout' | 'water' | 'focus' | 'food' | 'review' | 'reminders',
  boolean
>;
export type LifePart = 'workout' | 'food' | 'water' | 'focus';

const lifeParts: readonly LifePart[] = ['workout', 'food', 'water', 'focus'];

/** Only what this build really has. Goals join when they exist. */
export const partsOf = (features: Features): AppPart[] => [
  'day',
  ...lifeParts.filter((part) => features[part]),
];

/** What the person picked comes first. */
export function lifePartsFor(features: Features, chosen: readonly AppPart[]): LifePart[] {
  const there = lifeParts.filter((part) => features[part]);
  return [
    ...there.filter((part) => chosen.includes(part)),
    ...there.filter((part) => !chosen.includes(part)),
  ];
}

/** The pages that show how POS works. They ask nothing and can be seen again from Profile. */
export function tourFor(features: Features, chosen: readonly AppPart[] = []): StepId[] {
  const day: StepId[] = ['today', 'plan', ...(features.voice ? (['voice'] as const) : [])];
  const life: StepId[] = lifePartsFor(features, chosen).length ? ['life'] : [];
  const lifeFirst = chosen.length > 0 && !chosen.includes('day');
  return [
    ...(lifeFirst ? [...life, ...day] : [...day, ...life]),
    ...(features.review ? (['review'] as const) : []),
  ];
}

export function flowFor(features: Features, chosen: readonly AppPart[] = []): StepId[] {
  return [
    'welcome',
    // With only one part there is nothing to choose.
    ...(partsOf(features).length > 1 ? (['use'] as const) : []),
    ...tourFor(features, chosen),
    'body',
    'goal',
    // Its protein goal needs the weight and the goal from the pages before.
    ...(features.food && chosen.includes('food') ? (['food'] as const) : []),
    'hours',
    ...(features.reminders ? (['reminders'] as const) : []),
    'ready',
  ];
}

/** Where to open: the first page that is not finished yet. */
export const openStep = (flow: readonly StepId[], finished: readonly string[]): StepId =>
  flow.find((step) => !finished.includes(step)) ?? 'ready';
