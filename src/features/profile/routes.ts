import type { Href } from 'expo-router';

/** Kept with the feature, so removing Profile removes its routes too. */
export const profileRoutes = {
  home: '/(app)/settings',
  you: '/(app)/settings/you',
  about: '/(app)/settings/about',
  tour: '/(app)/settings/tour',
  password: '/(app)/settings/password',
  notifications: '/(app)/settings/notifications',
  app: '/(app)/settings/app',
  privacy: '/(app)/settings/privacy',
  help: '/(app)/settings/help',
  licenses: '/(app)/settings/licenses',
  remove: '/(app)/settings/delete',
  removeConfirm: '/(app)/settings/delete-confirm',
} as const satisfies Record<string, Href>;
