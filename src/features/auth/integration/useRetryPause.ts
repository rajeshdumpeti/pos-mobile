import { useMemo } from 'react';
import type { AuthFailure } from '../domain';
import { retryDeadline } from './authResilience';
import { useAuthoritativeDeadline } from './useVerification';

/** After "too many tries": how many seconds are left. Zero when the wait is over, undefined without one. */
export function useRetryPause(failure?: AuthFailure): number | undefined {
  const deadline = useMemo(
    () =>
      failure?.kind === 'operation' && failure.category === 'rateLimited'
        ? retryDeadline(failure)
        : undefined,
    [failure],
  );
  return useAuthoritativeDeadline(deadline).remainingSeconds;
}
