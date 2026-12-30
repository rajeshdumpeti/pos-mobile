import { planningRoot } from '@/features/today/PlanningProvider';

/** Under the account, so signing out removes it and nobody ever sees another person's answers. */
export const onboardingKey = (account: string) => [...planningRoot, account, 'onboarding'] as const;
