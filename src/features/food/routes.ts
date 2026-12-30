import type { Href } from 'expo-router';

/** Kept with the feature, so removing Food removes its routes too. */
export const foodRoutes = {
  home: '/(app)/food',
  goals: '/(app)/food/goals',
  add: '/(app)/food/add',
} as const satisfies Record<string, Href>;
