import { ApiError } from '@/api';
import { mapPlanningFailure } from '@/features/today/failure';

/** Plain words when finished focus time did not reach the server. Never says it is saved. */
export function focusFailure(error: unknown): string {
  const { code } = error instanceof ApiError ? error.metadata : { code: undefined };
  const category = error instanceof ApiError ? error.category : undefined;
  if (code === 'focus_not_enabled') return 'Focus is not available right now.';
  if (code === 'focus_day_full') return 'That was the most rounds POS keeps for one day.';
  if (category === 'network') return 'No signal, so your minutes are not saved yet.';
  const shared = mapPlanningFailure(error);
  if (shared.kind === 'unauthorized' || shared.kind === 'rateLimited') return shared.message;
  return 'Your minutes are not saved yet.';
}
