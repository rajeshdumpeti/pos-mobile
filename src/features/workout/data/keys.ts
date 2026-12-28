import { planningRoot } from '@/features/today/PlanningProvider';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const workoutKeys = {
  all: (account: string) => [...planningRoot, account, 'workout'] as const,
  overview: (account: string, zone: string) =>
    [...workoutKeys.all(account), 'overview', zone] as const,
  /** Workouts older than the overview, and single ones. */
  older: (account: string) => [...workoutKeys.all(account), 'older'] as const,
  pages: (account: string) => [...workoutKeys.older(account), 'pages'] as const,
  overviews: (account: string) => [...workoutKeys.all(account), 'overview'] as const,
};
