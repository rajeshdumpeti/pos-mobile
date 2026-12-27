import type { Href } from 'expo-router';

/** Kept with the feature, so removing Programs removes its routes too. */
export const programRoutes = {
  list: '/(app)/programs',
  form: '/(app)/programs/form',
  habit: '/(app)/programs/habit',
  home: '/(app)/programs/home',
  checkIn: '/(app)/programs/check-in',
  week: '/(app)/programs/week',
} as const satisfies Record<string, Href>;
