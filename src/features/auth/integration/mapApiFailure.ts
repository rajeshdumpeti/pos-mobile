import { ApiError } from '@/api';
import type { AuthFailure } from '../domain';
import { mapAuthFailure, OFFLINE_WORDS } from '../domain';
import { GoogleAccountError } from './google/googleAccount';

export function mapApiErrorToAuthFailure(error: unknown): AuthFailure {
  if (error instanceof GoogleAccountError)
    return {
      kind: 'operation',
      category: 'serverUnavailable',
      message:
        error.reason === 'missing'
          ? 'Google can’t be used in this version of POS. Please use your email.'
          : 'Google didn’t answer. Try again, or use your email.',
    };
  if (!(error instanceof ApiError)) return mapAuthFailure(undefined);
  if (error.category === 'network')
    return {
      kind: 'transport',
      category: 'offline',
      message: OFFLINE_WORDS,
    };
  if (error.category === 'timeout')
    return {
      kind: 'transport',
      category: 'timeout',
      message: 'No answer came. Check your connection and try again.',
    };
  if (error.category === 'cancelled')
    return { kind: 'transport', category: 'cancelled', message: 'The request was cancelled.' };
  if (error.category !== 'http') return mapAuthFailure(undefined);
  return mapAuthFailure({
    code: error.metadata.code,
    request_id: error.metadata.requestId,
    retry_after_seconds: error.metadata.retryAfterSeconds,
    retry_at: error.metadata.retryAt,
    actions: error.metadata.actions,
  });
}
