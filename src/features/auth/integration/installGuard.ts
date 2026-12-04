import type { AuthenticationService } from '@/api/services/authenticationService';
import type { CredentialVault } from './credentials';

/**
 * A flag kept in app storage, which iOS deletes with the app (unlike the Keychain). If it is
 * missing, this is a fresh install, so any Keychain credential left by an earlier install is stale.
 */
export type InstallMarkerStore = {
  read: () => Promise<boolean>;
  write: () => Promise<void>;
};

export type InstallGuardResult = {
  /** Resolves when the best-effort server revoke has finished. Never rejects. */
  revoked?: Promise<void>;
};
export type InstallGuard = () => Promise<InstallGuardResult>;

async function revokeStaleSession(
  service: Pick<AuthenticationService, 'refresh' | 'signOut'>,
  refreshCredential: string,
): Promise<void> {
  try {
    // Signing out needs an access credential, so exchange the stale refresh credential first.
    const value = await service.refresh(
      { refresh_token: refreshCredential },
      `mobile-install-revoke-${Date.now().toString(36)}`,
    );
    await service.signOut(value.access_token);
  } catch {
    // Best effort: the credential is already gone from this device and launch never waits for this.
  }
}

/**
 * Runs before session restore. On a fresh install it deletes the stored credential and last-known
 * account, starts the server revoke in the background, and then writes the marker. It never
 * throws and never waits for the network.
 */
export function createInstallGuard(
  vault: CredentialVault,
  service: Pick<AuthenticationService, 'refresh' | 'signOut'>,
  store: InstallMarkerStore,
): InstallGuard {
  return async () => {
    try {
      // If the marker cannot be read, keep the normal restore: wrongly signing out is worse.
      if (await store.read()) return {};
    } catch {
      return {};
    }
    let stale: string | undefined;
    try {
      const stored = await vault.readRefreshForValidation();
      if (stored.ok && stored.status === 'available') stale = stored.refreshCredential;
    } catch {
      // Unreadable: deletion below still runs.
    }
    let cleared = false;
    try {
      cleared = (await vault.clear()).ok;
    } catch {
      cleared = false;
    }
    // If deletion failed, leave the marker unwritten so the next launch tries again.
    if (!cleared) return {};
    try {
      await store.write();
    } catch {
      // The next launch repeats this, which is harmless: the Keychain is already empty.
    }
    return stale ? { revoked: revokeStaleSession(service, stale) } : {};
  };
}
