import { ApiError } from '@/api';
import { GoogleAccountError } from '@/features/auth/integration/google/googleAccount';

export type Problem = {
  kind: 'offline' | 'unsure' | 'off' | 'password' | 'wait' | 'same' | 'other';
  message: string;
  /** Epoch milliseconds: trying again earlier is refused. */
  waitUntil?: number;
};
const words: Record<Exclude<Problem['kind'], 'password' | 'wait'>, string> = {
  offline: 'No internet. Nothing was changed.',
  unsure: 'No answer came. Check your connection and try again.',
  off: 'This is not available right now.',
  same: 'Please choose a different one.',
  other: 'That didn’t work. Nothing was changed. Try again in a moment.',
};
const googleWords: Record<GoogleAccountError['reason'], string> = {
  closed: 'Google was closed. Nothing was changed.',
  failed: 'Google didn’t answer. Nothing was changed. Please try again.',
  missing: 'Google can’t be used in this version of POS. Please update the app.',
};
const DEFAULT_WAIT = 60;

/** A page that could not be read. Nothing was changed, so it does not talk about changes. */
export const readProblem = (problem: Problem) =>
  problem.kind === 'off'
    ? 'Your account can’t be shown right now. Everything in it is safe.'
    : 'We couldn’t load your account. Everything in it is safe.';

/** What went wrong, in plain words. It never repeats what was typed. */
export function problemOf(error: unknown, now = Date.now()): Problem {
  const of = (kind: keyof typeof words): Problem => ({ kind, message: words[kind] });
  if (error instanceof GoogleAccountError)
    return { kind: 'other', message: googleWords[error.reason] };
  if (!(error instanceof ApiError)) return of('other');
  if (error.category === 'network') return of('offline');
  if (error.category !== 'http') return of('unsure');
  const { code, status, triesLeft, retryAfterSeconds } = error.metadata;
  if (code === 'password_incorrect')
    return {
      kind: 'password',
      message: triesLeft
        ? `This is not your password. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`
        : 'This is not your password.',
    };
  if (code === 'google_account_mismatch')
    return {
      kind: 'other',
      message: 'This is another Google account. Choose the one you use for POS.',
    };
  if (status === 429) {
    const seconds = retryAfterSeconds ?? DEFAULT_WAIT;
    const minutes = Math.ceil(seconds / 60);
    return {
      kind: 'wait',
      message: `Too many tries. Please wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
      waitUntil: now + seconds * 1000,
    };
  }
  if (code === 'password_rejected') return of('same');
  // An older server does not know the page yet. Trying again can't help there either.
  if (code === 'profile_not_enabled' || code === 'route_not_found') return of('off');
  return of('other');
}

/** The same limits as the server. */
export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 1024;
export const NAME_MAX = 160;

export type PasswordMistake = { field: 'current' | 'next'; message: string };
/** Checked on the phone first, so no try is used up for nothing. */
export function passwordMistake(current: string, next: string): PasswordMistake | undefined {
  if (!current) return { field: 'current', message: 'Please type your password now.' };
  if (next.length < PASSWORD_MIN)
    return { field: 'next', message: `Please use at least ${PASSWORD_MIN} letters or numbers.` };
  if (next === current) return { field: 'next', message: words.same };
  return undefined;
}
