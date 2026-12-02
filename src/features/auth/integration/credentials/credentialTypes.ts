export type CredentialPair = { accessCredential: string; refreshCredential: string };
/** The last known account, kept with the refresh credential so an offline start can open signed in. */
export type StoredAccount = { accountId: string; onboardingRequired: boolean };
export type CredentialFailure = {
  ok: false;
  reason: 'unsupported' | 'readFailed' | 'writeFailed' | 'deleteFailed' | 'malformed';
};
export type CredentialReadResult =
  | { ok: true; status: 'missing' }
  | { ok: true; status: 'available'; refreshCredential: string; account?: StoredAccount }
  | CredentialFailure;
export type CredentialResult = { ok: true } | CredentialFailure;
export function isOpaqueCredential(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 2048 || /\s/.test(value))
    return false;
  return !Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  });
}
const accountIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseStoredAccount(value: unknown): StoredAccount | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (
    typeof record.accountId !== 'string' ||
    !accountIdPattern.test(record.accountId) ||
    typeof record.onboardingRequired !== 'boolean'
  )
    return undefined;
  return { accountId: record.accountId, onboardingRequired: record.onboardingRequired };
}
