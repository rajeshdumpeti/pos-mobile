import type { AuthFailure } from './authOperation';

const is =
  (...codes: string[]) =>
  (failure?: AuthFailure) =>
    failure?.kind === 'operation' && failure.code !== undefined && codes.includes(failure.code);

/** The password has to be typed again. */
export const isRefusedPassword = is('invalid_credentials', 'google_password_incorrect');
/** Long enough, but on the list of common ones: said at the field, not above it. */
export const isCommonPassword = is('password_rejected');
export const isWrongCode = is('verification_code_invalid');
