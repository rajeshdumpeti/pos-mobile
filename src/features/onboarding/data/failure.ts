import { ApiError } from '@/api';

export type OnboardingFailure = {
  kind: 'offline' | 'limited' | 'forbidden' | 'server' | 'other';
  message: string;
};

/** Said beside the button. The answer always stays on the page, and every message says so. */
export function onboardingFailure(error: unknown): OnboardingFailure {
  if (error instanceof ApiError) {
    const { status, retryAfterSeconds: seconds } = error.metadata;
    if (error.category === 'network')
      return {
        kind: 'offline',
        message: 'Not saved yet. You’re offline, your answer is still here.',
      };
    if (status === 429)
      return {
        kind: 'limited',
        message: seconds
          ? `That was a lot of tries. Please wait ${seconds} seconds.`
          : 'That was a lot of tries. Please wait a moment.',
      };
    if (status === 403)
      return {
        kind: 'forbidden',
        message: 'This account can’t be set up right now. Please log out and sign in again.',
      };
    if (error.category === 'timeout' || (status !== undefined && status >= 500))
      return {
        kind: 'server',
        message: 'Not saved yet. This is on our side, your answer is still here.',
      };
  }
  return { kind: 'other', message: 'Not saved yet. Please try again.' };
}
