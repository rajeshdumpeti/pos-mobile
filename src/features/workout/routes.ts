import type { Href } from 'expo-router';

/** Kept with the feature, so removing Workout removes its routes too. */
export const workoutRoutes = {
  home: '/(app)/workout',
  questions: '/(app)/workout/questions',
  plan: '/(app)/workout/plan',
  session: '/(app)/workout/session',
  exercises: '/(app)/workout/exercises',
} as const satisfies Record<string, Href>;
