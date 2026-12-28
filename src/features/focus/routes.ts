import type { Href } from 'expo-router';

/** Kept with the feature, so removing Focus removes its route too. */
export const focusRoutes = { timer: '/(app)/focus' } as const satisfies Record<string, Href>;
