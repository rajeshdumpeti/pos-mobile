import { ApiError } from '@/api';
import type { components } from '@/api/generated/schema';
import type { AuthenticationService } from '@/api/services/authenticationService';
import type { SessionState, SessionSummary } from '../session';
import type { CredentialVault } from './credentials';
import type { InstallGuard } from './installGuard';
import type { RegistrationWorkflow } from './registrationWorkflow';

type Schemas = components['schemas'];
type SignInResult = { kind: 'authenticated' } | { kind: 'verificationRequired' };

function summary(
  value: Schemas['SessionTokenResponse'] | Schemas['CurrentSessionResponse'],
): SessionSummary {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (
    !uuid.test(value.account_id) ||
    !uuid.test(value.session_id) ||
    typeof value.onboarding_required !== 'boolean'
  )
    throw new Error('Session response is invalid.');
  return {
    accountId: value.account_id,
    onboardingRequired: value.onboarding_required,
    ...('display_name' in value && value.display_name ? { displayName: value.display_name } : {}),
  };
}

function credentials(value: Schemas['SessionTokenResponse']) {
  if (
    value.token_type !== 'Bearer' ||
    !value.access_token ||
    !value.refresh_token ||
    !Number.isFinite(Date.parse(value.access_expires_at)) ||
    !Number.isFinite(Date.parse(value.refresh_expires_at))
  )
    throw new Error('Session response is invalid.');
  return { accessCredential: value.access_token, refreshCredential: value.refresh_token };
}

function accessExpiry(value: Schemas['SessionTokenResponse']): number {
  return Date.parse(value.access_expires_at);
}

const terminalCodes = new Set([
  'refresh_session_invalid',
  'refresh_session_expired',
  'refresh_session_replayed',
  'refresh_idempotency_conflict',
  'authentication_required',
  'access_token_invalid',
  'account_unavailable',
]);

/** Renew the access token this long before it expires, and retry a failed renewal after this. */
export const RENEW_BEFORE_EXPIRY_MS = 60_000;
export const RENEWAL_RETRY_MS = 30_000;
/** Never schedule renewals closer together than this, even if the device clock is wrong. */
const MIN_RENEWAL_DELAY_MS = 15_000;

const isOffline = (error: unknown) =>
  error instanceof ApiError && (error.category === 'network' || error.category === 'timeout');

export function createSessionWorkflow(
  service: AuthenticationService,
  vault: CredentialVault,
  registration: RegistrationWorkflow,
  installGuard?: InstallGuard,
) {
  let state: SessionState = { status: 'restoring' };
  let bootstrap: Promise<void> | undefined;
  let refreshing: Promise<boolean> | undefined;
  let retryableRefresh: { credential: string; idempotencyKey: string } | undefined;
  let sequence = 0;
  let revision = 0;
  let accessExpiresAt: number | undefined;
  let renewalTimer: ReturnType<typeof setTimeout> | undefined;
  // Signed in from the last known account while offline: there is no access credential yet.
  let awaitingFirstRenewal = false;
  const listeners = new Set<() => void>();
  const renewalListeners = new Set<() => void>();
  const stopRenewalTimer = () => {
    if (renewalTimer !== undefined) clearTimeout(renewalTimer);
    renewalTimer = undefined;
  };
  const publish = (next: SessionState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  const clear = async () => {
    revision += 1;
    retryableRefresh = undefined;
    stopRenewalTimer();
    accessExpiresAt = undefined;
    awaitingFirstRenewal = false;
    const secureDeletion = vault.clear();
    registration.clear();
    publish({ status: 'signedOut' });
    await secureDeletion;
  };
  const establish = async (value: Schemas['SessionTokenResponse']) => {
    const account = summary(value);
    const committed = await vault.commit(credentials(value), {
      accountId: account.accountId,
      onboardingRequired: account.onboardingRequired,
    });
    if (!committed.ok) {
      await clear();
      throw new Error('Secure session storage is unavailable.');
    }
    accessExpiresAt = accessExpiry(value);
    awaitingFirstRenewal = false;
    publish({ status: 'signedIn', account });
    scheduleRenewal();
    // The sign-in answer has no display name. Fetch it in the background: it never delays or
    // fails sign-in, and it is dropped if the session changed in the meantime.
    const expected = revision;
    void service
      .getCurrentSession(value.access_token)
      .then((current) => {
        if (
          expected !== revision ||
          state.status !== 'signedIn' ||
          state.account.accountId !== account.accountId
        )
          return;
        const { displayName } = summary(current);
        if (displayName && displayName !== state.account.displayName)
          publish({ status: 'signedIn', account: { ...state.account, displayName } });
      })
      .catch(() => undefined);
  };
  // Defined below `refresh`; renewal and refresh call each other through these bindings.
  let scheduleRenewal: (delay?: number) => void = () => undefined;
  const refresh = (expectedRevision = revision) => {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      let attempt = retryableRefresh;
      if (!attempt) {
        const stored = await vault.readRefreshForValidation();
        if (expectedRevision !== revision) return false;
        if (!stored.ok || stored.status !== 'available') {
          await clear();
          return false;
        }
        attempt = {
          credential: stored.refreshCredential,
          idempotencyKey: `mobile-refresh-${Date.now().toString(36)}-${++sequence}`,
        };
      }
      try {
        const value = await service.refresh(
          { refresh_token: attempt.credential },
          attempt.idempotencyKey,
        );
        if (expectedRevision !== revision) return false;
        const issued = summary(value);
        const rotated = await vault.rotate(credentials(value), {
          accountId: issued.accountId,
          onboardingRequired: issued.onboardingRequired,
        });
        if (!rotated.ok) throw new Error('Secure session storage is unavailable.');
        const current = await service.getCurrentSession(value.access_token);
        if (expectedRevision !== revision) return false;
        accessExpiresAt = accessExpiry(value);
        const wasAwaiting = awaitingFirstRenewal;
        awaitingFirstRenewal = false;
        publish({ status: 'signedIn', account: summary(current) });
        retryableRefresh = undefined;
        scheduleRenewal();
        if (wasAwaiting) renewalListeners.forEach((listener) => listener());
        return true;
      } catch (error) {
        if (expectedRevision !== revision) return false;
        const code = error instanceof ApiError ? error.metadata.code : undefined;
        if (
          !(error instanceof ApiError) ||
          error.category === 'invalidResponse' ||
          terminalCodes.has(code ?? '')
        ) {
          retryableRefresh = undefined;
          await clear();
        } else {
          // Offline, a timeout or a server problem is not a reason to sign out: keep the
          // session, keep the same attempt for a retry, and try again soon.
          retryableRefresh = attempt;
          scheduleRenewal(RENEWAL_RETRY_MS);
        }
        throw error;
      } finally {
        refreshing = undefined;
      }
    })();
    return refreshing;
  };
  const initialize = () => {
    if (!bootstrap)
      bootstrap = (async () => {
        const expectedRevision = revision;
        // A fresh install must not inherit a Keychain credential from an earlier install.
        await installGuard?.();
        const stored = await vault.readRefreshForValidation();
        if (expectedRevision !== revision) return;
        if (!stored.ok || stored.status === 'missing') return clear();
        try {
          await refresh(expectedRevision);
        } catch (error) {
          if (expectedRevision !== revision || !(error instanceof ApiError)) return;
          if (isOffline(error) && stored.account) {
            // Valid stored credentials but no network: open the app as the last known account and
            // renew the token when the network returns.
            awaitingFirstRenewal = true;
            publish({
              status: 'signedIn',
              account: {
                accountId: stored.account.accountId,
                onboardingRequired: stored.account.onboardingRequired,
              },
            });
            scheduleRenewal(RENEWAL_RETRY_MS);
            return;
          }
          const reason =
            error.category === 'network'
              ? 'offline'
              : error.category === 'timeout'
                ? 'timeout'
                : 'unavailable';
          publish({ status: 'restorationFailed', reason });
        }
      })();
    return bootstrap;
  };
  /** Renews when the access token is missing or has under a minute left. Rejects on failure. */
  const renewIfNeeded = async (): Promise<boolean> => {
    if (state.status !== 'signedIn') return false;
    const remaining = (accessExpiresAt ?? 0) - Date.now();
    if (vault.getAccessCredential() && remaining > RENEW_BEFORE_EXPIRY_MS) return false;
    return refresh();
  };
  scheduleRenewal = (delay) => {
    stopRenewalTimer();
    if (state.status !== 'signedIn') return;
    const wait = Math.max(
      MIN_RENEWAL_DELAY_MS,
      delay ?? (accessExpiresAt ?? 0) - Date.now() - RENEW_BEFORE_EXPIRY_MS,
    );
    renewalTimer = setTimeout(() => {
      renewalTimer = undefined;
      renewIfNeeded().catch(() => undefined);
    }, wait);
  };
  /**
   * The shared answer to a 401 for every feature: one renewal for all callers. Resolves the
   * credential to retry with, or undefined when the session ended. A network or timeout failure
   * rejects and leaves the person signed in.
   */
  const renewAfterUnauthorized = async (rejected: string): Promise<string | undefined> => {
    if (state.status !== 'signedIn') return undefined;
    const current = vault.getAccessCredential();
    if (current && current !== rejected) return current;
    try {
      await refresh();
    } catch (error) {
      if (isOffline(error) || state.status === 'signedIn') throw error;
      return undefined;
    }
    return state.status === 'signedIn' ? vault.getAccessCredential() : undefined;
  };
  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    initialize,
    retryRestoration: () => {
      if (state.status !== 'signedOut' && state.status !== 'restorationFailed') return initialize();
      bootstrap = undefined;
      return initialize();
    },
    signIn: async (email: string, password: string): Promise<SignInResult> => {
      revision += 1;
      retryableRefresh = undefined;
      const value = await service.signIn({ email, password });
      if ('code' in value) {
        if (value.code !== 'email_not_verified' || !value.actions.includes('verify_email'))
          throw new Error('Verification continuation is invalid.');
        registration.replaceVerificationContinuation(value.verification_flow);
        return { kind: 'verificationRequired' };
      }
      await establish(value);
      return { kind: 'authenticated' };
    },
    signInWithGoogle: async (body: Schemas['GoogleSignInRequest']): Promise<void> => {
      revision += 1;
      retryableRefresh = undefined;
      await establish(await service.signInWithGoogle(body));
    },
    refresh,
    renewIfNeeded,
    renewAfterUnauthorized,
    /** Called after the first renewal that follows an offline start. */
    subscribeRenewed: (listener: () => void) => {
      renewalListeners.add(listener);
      return () => {
        renewalListeners.delete(listener);
      };
    },
    logout: async () => {
      const access = vault.getAccessCredential();
      await clear();
      try {
        if (access) await service.signOut(access);
      } catch {
        // Local credential destruction is authoritative for offline logout.
      }
    },
    logoutAll: async () => {
      const access = vault.getAccessCredential();
      await clear();
      if (!access) return false;
      try {
        await service.signOutAll(access);
        return true;
      } catch {
        return false;
      }
    },
    clear,
    /** The person changed their name: the greeting and the avatar follow at once. */
    rename: (displayName: string) => {
      if (state.status === 'signedIn')
        publish({ status: 'signedIn', account: { ...state.account, displayName } });
    },
  };
}

export type SessionWorkflow = ReturnType<typeof createSessionWorkflow>;
