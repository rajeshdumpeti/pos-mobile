import { ApiError } from '@/api';
import { mapPlanningFailure } from '@/features/today/failure';

export type WorkoutFailure = {
  kind: 'off' | 'offline' | 'unsure' | 'conflict' | 'gone' | 'invalid' | 'other';
  message: string;
  requestId?: string;
};

const copy: Record<WorkoutFailure['kind'], string> = {
  off: 'Workout is not available yet.',
  offline: 'No signal. Nothing is lost. Try again when you are back online.',
  unsure: 'The answer did not arrive. Tap again, it is never saved twice.',
  conflict: 'Your plan was changed on another phone. Open the newest one to go on.',
  gone: 'This plan was already deleted.',
  invalid: 'Something in the plan is not right. Check the names and numbers. Nothing was saved.',
  other: 'Workout is not working right now. Your changes are still here. Try again in a moment.',
};
/** The same problems while only reading: nothing was being saved, so nothing is said about it. */
const readingCopy: Partial<typeof copy> = {
  offline: 'No signal. This is what you last saw here.',
  unsure: 'That took too long. Try again.',
  other: 'We could not load your workouts. Nothing is lost. Try again in a moment.',
};
const codes: Record<string, WorkoutFailure['kind']> = {
  workout_not_enabled: 'off',
  workout_plan_not_found: 'gone',
  workout_version_conflict: 'conflict',
  request_validation_failed: 'invalid',
};

const sendingCopy: Partial<typeof copy> = {
  off: 'Workout is not available right now. Your workout stays on this phone.',
  offline: 'Waiting for the signal. Your workout is safe on this phone.',
  unsure: 'Waiting for the signal. Your workout is safe on this phone.',
  invalid: 'The server did not accept this workout. It is still on this phone.',
  other: 'Your workout is not saved yet. It is safe on this phone.',
};
/** A finished workout that did not reach the server. It always stays on the phone. */
export function mapSendingFailure(error: unknown): { waits: boolean; message: string } {
  const { kind, message } = mapWorkoutFailure(error);
  const code = error instanceof ApiError ? error.metadata.code : undefined;
  if (code === 'workout_day_full')
    return { waits: false, message: '10 workouts is the most POS keeps for one day.' };
  if (code === 'workout_not_found')
    return { waits: false, message: 'This workout was deleted on another phone.' };
  return { waits: kind === 'offline' || kind === 'unsure', message: sendingCopy[kind] ?? message };
}

const deletingCopy: Partial<typeof copy> = {
  offline: 'No signal. Deleting needs one. Your workout is still here.',
  unsure: 'The answer did not arrive. Tap again.',
  other: 'We could not delete this workout. Try again in a moment.',
};
export function mapDeletingFailure(error: unknown): WorkoutFailure {
  const failure = mapWorkoutFailure(error);
  return { ...failure, message: deletingCopy[failure.kind] ?? failure.message };
}

/** Plain words for every error. A wrong or missing answer never reads as saved. */
export function mapWorkoutFailure(error: unknown, reading = false): WorkoutFailure {
  const metadata = error instanceof ApiError ? error.metadata : {};
  const known = metadata.code ? codes[metadata.code] : undefined;
  const category = error instanceof ApiError ? error.category : undefined;
  const kind =
    known ?? (category === 'network' ? 'offline' : category === 'timeout' ? 'unsure' : 'other');
  const shared = mapPlanningFailure(error);
  // Signing in again and rate limits read the same everywhere in POS.
  const message =
    kind === 'other' && (shared.kind === 'unauthorized' || shared.kind === 'rateLimited')
      ? shared.message
      : ((reading ? readingCopy[kind] : undefined) ?? copy[kind]);
  return { kind, message, ...(metadata.requestId ? { requestId: metadata.requestId } : {}) };
}
