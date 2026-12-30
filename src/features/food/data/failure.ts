import { ApiError } from '@/api';
import { mapPlanningFailure } from '@/features/today/failure';

export type FoodFailure = { kind: 'off' | 'offline' | 'unsure' | 'other'; message: string };

const codeOf = (error: unknown) => (error instanceof ApiError ? error.metadata.code : undefined);

function kindOf(error: unknown): FoodFailure['kind'] {
  if (codeOf(error) === 'food_not_enabled') return 'off';
  const category = error instanceof ApiError ? error.category : undefined;
  return category === 'network' ? 'offline' : category === 'timeout' ? 'unsure' : 'other';
}
const shared = (error: unknown) => {
  const { kind, message } = mapPlanningFailure(error);
  // Signing in again and rate limits read the same everywhere in POS.
  return kind === 'unauthorized' || kind === 'rateLimited' ? message : undefined;
};

export function mapReadingFailure(error: unknown): FoodFailure {
  const kind = kindOf(error);
  const copy = {
    off: 'Food is not available yet.',
    offline: 'No signal. You can still add food. It waits on this phone.',
    unsure: 'That took too long. Try again.',
    other: 'We could not load your food. Nothing is lost. Try again in a moment.',
  };
  return { kind, message: shared(error) ?? copy[kind] };
}

/** Goals, own foods and saved meals need a signal. */
export function mapSavingFailure(error: unknown): string {
  const copy = {
    off: 'Food is not available right now.',
    offline: 'No signal. This needs one. Nothing was changed.',
    unsure: 'The answer did not arrive. Tap again, it is never saved twice.',
    other: 'We could not save this. Try again in a moment.',
  };
  if (codeOf(error) === 'food_limit_reached')
    return 'This is the most POS keeps. Delete one first.';
  return shared(error) ?? copy[kindOf(error)];
}

export type SendingProblem =
  /** It stays on the phone and goes again by itself. */
  | { kind: 'waits' }
  /** It was deleted on another phone. */
  | { kind: 'gone' }
  | { kind: 'refused'; message: string };
/** Food that did not reach the server. It is never lost silently. */
export function mapSendingProblem(error: unknown): SendingProblem {
  const code = codeOf(error);
  if (code === 'food_entry_not_found') return { kind: 'gone' };
  if (code === 'food_limit_reached')
    return { kind: 'refused', message: '80 foods is the most POS keeps for one day.' };
  if (code === 'food_goals_missing') return { kind: 'refused', message: 'Set your goals first.' };
  if (code === 'request_validation_failed' || code === 'food_conflict')
    return { kind: 'refused', message: 'The server did not accept this. Check it, or delete it.' };
  return { kind: 'waits' };
}
