import { planningRoot } from '@/features/today/PlanningProvider';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const foodKeys = {
  all: (account: string) => [...planningRoot, account, 'food'] as const,
  overview: (account: string, zone: string) => [...foodKeys.all(account), zone] as const,
  about: (account: string) => [...foodKeys.all(account), 'about'] as const,
};
