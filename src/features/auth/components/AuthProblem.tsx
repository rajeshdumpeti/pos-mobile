import { Banner } from '@/design-system/daylight';
import type { AuthFailure } from '../domain';
import { clock } from '../domain/words';

/** What went wrong, said once above the fields, with the time left when there is one. */
export function AuthProblem({
  failure,
  wait,
  onRetry,
}: {
  failure?: AuthFailure;
  /** Seconds until the next try, from `useRetryPause`. */
  wait?: number;
  onRetry?: () => void;
}) {
  if (!failure || failure.kind === 'localValidation') return null;
  if (failure.kind === 'transport')
    return (
      <Banner
        variant={failure.category === 'offline' ? 'offline' : 'error'}
        alert
        message={failure.message}
        actionLabel={onRetry ? 'Try again' : undefined}
        onAction={onRetry}
      />
    );
  // The wait is over: nothing to say any more.
  if (wait === 0) return null;
  return wait ? (
    <Banner
      variant="error"
      alert
      // Said once and not every second.
      announce={false}
      message={`Too many tries. We paused this to protect the account. Try again in ${clock(wait)}.`}
    />
  ) : (
    <Banner variant="error" alert message={failure.message} />
  );
}
