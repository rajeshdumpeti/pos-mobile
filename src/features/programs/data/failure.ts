import { ApiError } from '@/api';
import { mapPlanningFailure } from '@/features/today/failure';

export type ProgramsFailure = {
  kind: 'off' | 'offline' | 'conflict' | 'state' | 'active' | 'gone' | 'invalid' | 'other';
  message: string;
  requestId?: string;
};

const copy: Record<ProgramsFailure['kind'], string> = {
  off: 'Programs is not available yet.',
  offline: 'You’re offline. Connect and try again.',
  conflict: 'This program changed on another device. We loaded the latest version.',
  state: 'That can’t be done right now. We loaded the latest version.',
  active: 'You already have an active program. End it before starting a new one.',
  gone: 'This program is no longer available.',
  invalid: 'Check the name, targets and points. Nothing was saved.',
  other: 'Programs is temporarily unavailable. Try again.',
};
const codes: Record<string, ProgramsFailure['kind']> = {
  programs_not_enabled: 'off',
  program_not_found: 'gone',
  program_version_conflict: 'conflict',
  program_state_conflict: 'state',
  program_already_active: 'active',
  request_validation_failed: 'invalid',
};

/** Plain words for every Programs error. A wrong or missing answer never reads as saved. */
export function mapProgramsFailure(error: unknown): ProgramsFailure {
  const metadata = error instanceof ApiError ? error.metadata : {};
  const known = metadata.code ? codes[metadata.code] : undefined;
  const kind =
    known ?? (error instanceof ApiError && error.category === 'network' ? 'offline' : 'other');
  const shared = mapPlanningFailure(error);
  // Signing in again and rate limits read the same everywhere in POS.
  const message =
    kind === 'other' && (shared.kind === 'unauthorized' || shared.kind === 'rateLimited')
      ? shared.message
      : copy[kind];
  return { kind, message, ...(metadata.requestId ? { requestId: metadata.requestId } : {}) };
}
