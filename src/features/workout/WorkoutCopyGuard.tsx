import { useEffect } from 'react';
import { isWorkoutBuildEnabled } from '@/config/env';
import { useSession } from '@/features/auth/session';
import { planCopy } from './data/planCopy';

/**
 * Mounted once at the root, above the signed-in app, so it still sees the session end. Deletes the
 * copy of the plan on sign-out, for another account, and when this build has no Workout. While a
 * session is being restored nothing is touched: the person may still be signed in.
 */
export function WorkoutCopyGuard() {
  const session = useSession();
  const { status } = session;
  const account = session.status === 'signedIn' ? session.account.accountId : undefined;
  useEffect(() => {
    if (status === 'signedOut' || !isWorkoutBuildEnabled()) void planCopy.clear();
    else if (status === 'signedIn') void planCopy.clear(account);
  }, [account, status]);
  return null;
}
