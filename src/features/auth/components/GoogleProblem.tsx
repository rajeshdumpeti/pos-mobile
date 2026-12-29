import { Banner } from '@/design-system/daylight';
import type { AuthFailure } from '../domain';
import { AuthProblem } from './AuthProblem';

/** What a page needs to offer "Continue with Google". Comes from `useGoogle`. */
export type GoogleChoice = {
  available: boolean;
  busy: boolean;
  /** Google's window was closed without choosing. */
  closed: boolean;
  failure?: AuthFailure;
  choose: () => void;
};

export function GoogleProblem({ google, wait }: { google?: GoogleChoice; wait?: number }) {
  if (google?.closed)
    return <Banner variant="notice" message="Google was closed. Nothing changed." />;
  return <AuthProblem failure={google?.failure} wait={wait} onRetry={google?.choose} />;
}
