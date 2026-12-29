import type { Href } from 'expo-router';

/** Kept with the feature, so removing Review removes its routes too. */
export const reviewRoutes = {
  pictures: '/(app)/review-pictures',
} as const satisfies Record<string, Href>;
