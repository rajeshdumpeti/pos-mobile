import { createHttpClient, type AuthorizationHandler } from './httpClient';

/**
 * The session workflow registers itself here when it is created, so every feature that uses an
 * authorized client shares one renewal path. Without a registered handler a 401 is just an error.
 */
let handler: AuthorizationHandler | undefined;

export function setAuthorizationHandler(next: AuthorizationHandler | undefined): void {
  handler = next;
}

const bridge: AuthorizationHandler = {
  renew: (rejected) => (handler ? handler.renew(rejected) : Promise.resolve(undefined)),
  rejected: () => handler?.rejected(),
};

/** The HTTP client for authenticated feature traffic (planning, inbox, onboarding, flags). */
export function createAuthorizedHttpClient(options: {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  requestIdFactory?: () => string;
}) {
  return createHttpClient({ ...options, authorizer: bridge });
}
