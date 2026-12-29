import { z } from 'zod';

import type {
  AuthContractFailureCode,
  AuthOperationFailure,
  AuthTransportFailure,
} from './authOperation';

export const OFFLINE_WORDS = 'You’re offline. Everything you typed is still here.';

const knownCodes = [
  'invalid_credentials',
  'email_not_verified',
  'account_unavailable',
  'account_already_exists',
  'refresh_session_invalid',
  'refresh_session_expired',
  'refresh_session_replayed',
  'refresh_idempotency_conflict',
  'authentication_required',
  'access_token_invalid',
  'access_token_expired',
  'verification_flow_invalid',
  'verification_flow_expired',
  'verification_code_invalid',
  'verification_code_expired',
  'verification_attempts_exceeded',
  'resend_cooldown_active',
  'reset_token_invalid',
  'reset_token_expired',
  'password_rejected',
  'legal_acceptance_outdated',
  'legal_consent_required',
  'legal_consent_not_applicable',
  'authentication_configuration_unavailable',
  'dependency_unavailable',
  'internal_server_error',
  'rate_limited',
  'request_validation_failed',
  'request_too_large',
  'unsupported_media_type',
  'google_sign_in_not_enabled',
  'google_credential_invalid',
  'google_sign_up_required',
  'google_password_required',
  'google_password_incorrect',
  'google_account_mismatch',
] as const satisfies readonly AuthContractFailureCode[];

const failureEnvelope = z
  .object({
    code: z.enum(knownCodes),
    request_id: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/)
      .optional(),
    retry_after_seconds: z.number().int().min(1).max(3600).optional(),
    retry_at: z
      .string()
      .max(64)
      .refine((value) => Number.isFinite(Date.parse(value)))
      .optional(),
    actions: z
      .array(z.enum(['verify_email', 'refresh_registration_policy', 'sign_in', 'forgot_password']))
      .max(4)
      .optional(),
  })
  .passthrough();

const presentations: Record<
  AuthContractFailureCode,
  Pick<AuthOperationFailure, 'category' | 'message'>
> = {
  invalid_credentials: {
    category: 'invalidCredentials',
    message: 'Email or password isn’t right. Try again, or reset your password.',
  },
  email_not_verified: {
    category: 'verificationRequired',
    message: 'One step left: confirm your email first.',
  },
  account_unavailable: {
    category: 'securityDenied',
    message: 'This account can’t be used right now.',
  },
  account_already_exists: {
    category: 'securityDenied',
    message: 'You already have an account with this email. Please sign in.',
  },
  refresh_session_invalid: { category: 'securityDenied', message: 'Please sign in again.' },
  refresh_session_expired: { category: 'securityDenied', message: 'Please sign in again.' },
  refresh_session_replayed: { category: 'securityDenied', message: 'Please sign in again.' },
  refresh_idempotency_conflict: { category: 'securityDenied', message: 'Please sign in again.' },
  authentication_required: { category: 'securityDenied', message: 'Please sign in again.' },
  access_token_invalid: { category: 'securityDenied', message: 'Please sign in again.' },
  access_token_expired: { category: 'securityDenied', message: 'Please sign in again.' },
  verification_flow_invalid: {
    category: 'verificationUnavailable',
    message: 'This code can’t be used any more. Sign in to get a new one.',
  },
  verification_flow_expired: {
    category: 'verificationUnavailable',
    message: 'This took a little long. Sign in to get a new code.',
  },
  verification_code_invalid: {
    category: 'verificationUnavailable',
    message: 'That code isn’t right. Check the email and try again.',
  },
  verification_code_expired: {
    category: 'verificationUnavailable',
    message: 'This code is older than 10 minutes. Send a new one below.',
  },
  verification_attempts_exceeded: {
    category: 'rateLimited',
    message: 'Too many wrong codes. Send a new one below.',
  },
  resend_cooldown_active: {
    category: 'rateLimited',
    message: 'A code was just sent. Please wait a moment for the next one.',
  },
  reset_token_invalid: {
    category: 'resetUnavailable',
    message: 'This link doesn’t work any more.',
  },
  reset_token_expired: {
    category: 'resetUnavailable',
    message: 'This link has expired.',
  },
  password_rejected: {
    category: 'securityDenied',
    message: 'This password is too common. Try a short sentence.',
  },
  legal_acceptance_outdated: {
    category: 'securityDenied',
    message: 'The terms have changed. Please look at them again.',
  },
  legal_consent_required: {
    category: 'securityDenied',
    message: 'Please accept both documents to go on.',
  },
  legal_consent_not_applicable: {
    category: 'securityDenied',
    message: 'Something on this page has changed. Please try again.',
  },
  authentication_configuration_unavailable: {
    category: 'serverUnavailable',
    message: 'New accounts can’t be made right now. Try again in a moment.',
  },
  dependency_unavailable: {
    category: 'serverUnavailable',
    message: 'POS can’t be reached right now. Try again in a moment.',
  },
  internal_server_error: {
    category: 'serverUnavailable',
    message: 'POS can’t be reached right now. Try again in a moment.',
  },
  rate_limited: {
    category: 'rateLimited',
    message: 'Too many tries. Please wait a moment.',
  },
  request_validation_failed: {
    category: 'unexpected',
    message: 'Something here isn’t right. Please check it and try again.',
  },
  request_too_large: {
    category: 'unexpected',
    message: 'That didn’t work. Please try again.',
  },
  unsupported_media_type: {
    category: 'unexpected',
    message: 'That didn’t work. Please try again.',
  },
  google_sign_in_not_enabled: {
    category: 'serverUnavailable',
    message: 'Google can’t be used right now. Please use your email.',
  },
  google_credential_invalid: {
    category: 'unexpected',
    message: 'This took a little long. Please continue with Google again.',
  },
  google_sign_up_required: {
    category: 'unexpected',
    message: 'There is no account for this Google account yet.',
  },
  google_password_required: {
    category: 'unexpected',
    message: 'You already have an account with this email.',
  },
  google_password_incorrect: {
    category: 'invalidCredentials',
    message: 'That password isn’t right. Try again.',
  },
  google_account_mismatch: {
    category: 'securityDenied',
    message: 'This is another Google account. Choose the one you use for POS.',
  },
};

export function mapAuthFailure(input: unknown): AuthOperationFailure {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const requestId =
    typeof raw.request_id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(raw.request_id)
      ? raw.request_id
      : undefined;
  const retryAfterSeconds =
    typeof raw.retry_after_seconds === 'number' &&
    Number.isInteger(raw.retry_after_seconds) &&
    raw.retry_after_seconds >= 1 &&
    raw.retry_after_seconds <= 3600
      ? raw.retry_after_seconds
      : undefined;
  const retryAt =
    typeof raw.retry_at === 'string' &&
    raw.retry_at.length <= 64 &&
    Number.isFinite(Date.parse(raw.retry_at))
      ? raw.retry_at
      : undefined;
  const allowedActions = [
    'verify_email',
    'refresh_registration_policy',
    'sign_in',
    'forgot_password',
  ];
  const actions = Array.isArray(raw.actions)
    ? raw.actions.filter((action) => typeof action === 'string' && allowedActions.includes(action))
    : undefined;
  const parsed = failureEnvelope.safeParse({
    code: raw.code,
    request_id: requestId,
    retry_after_seconds: retryAfterSeconds,
    retry_at: retryAt,
    actions,
  });
  if (!parsed.success) {
    return {
      kind: 'operation',
      category: 'unexpected',
      message: 'That didn’t work. Please try again.',
    };
  }
  const presentation = presentations[parsed.data.code];
  return {
    kind: 'operation',
    code: parsed.data.code,
    ...presentation,
    ...(parsed.data.request_id ? { requestId: parsed.data.request_id } : {}),
    ...(parsed.data.retry_after_seconds
      ? { retryAfterSeconds: parsed.data.retry_after_seconds }
      : {}),
    ...(parsed.data.retry_at ? { retryAt: parsed.data.retry_at } : {}),
    ...(parsed.data.actions ? { actions: parsed.data.actions } : {}),
  };
}

export function offlineAuthFailure(): AuthTransportFailure {
  return {
    kind: 'transport',
    category: 'offline',
    message: OFFLINE_WORDS,
  };
}
