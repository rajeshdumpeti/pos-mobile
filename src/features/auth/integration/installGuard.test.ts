import { createInstallGuard, type InstallMarkerStore } from './installGuard';
import { createSessionWorkflow } from './sessionWorkflow';

const tokens = {
  access_token: 'revoke-access-value',
  refresh_token: 'rotated-refresh-value',
  token_type: 'Bearer' as const,
  access_expires_at: '2026-12-03T12:10:00Z',
  refresh_expires_at: '2027-01-02T12:00:00Z',
  account_id: '00000000-0000-4000-8000-000000000001',
  session_id: '00000000-0000-4000-8000-000000000002',
  onboarding_required: false,
};

const created: Array<{ clear: () => Promise<void> }> = [];
afterEach(async () => {
  await Promise.all(created.splice(0).map((workflow) => workflow.clear()));
});

function setup({ marker = false, staleCredential = true, clearOk = true } = {}) {
  let markerPresent = marker;
  let refresh: string | undefined = staleCredential ? 'stale-refresh-value' : undefined;
  const store: InstallMarkerStore = {
    read: jest.fn(async () => markerPresent),
    write: jest.fn(async () => {
      markerPresent = true;
    }),
  };
  const vault = {
    commit: jest.fn(async () => ({ ok: true as const })),
    rotate: jest.fn(async () => ({ ok: true as const })),
    getAccessCredential: () => undefined,
    readRefreshForValidation: jest.fn(async () =>
      refresh
        ? ({
            ok: true,
            status: 'available',
            refreshCredential: refresh,
            account: { accountId: tokens.account_id, onboardingRequired: false },
          } as const)
        : ({ ok: true, status: 'missing' } as const),
    ),
    clear: jest.fn(async () => {
      if (!clearOk) return { ok: false as const, reason: 'deleteFailed' as const };
      refresh = undefined;
      return { ok: true as const };
    }),
  };
  const service = {
    refresh: jest.fn(async () => tokens),
    signOut: jest.fn(async () => undefined),
    getCurrentSession: jest.fn(async () => tokens),
  };
  const registration = { replaceVerificationContinuation: jest.fn(), clear: jest.fn() };
  const guard = createInstallGuard(vault as never, service as never, store);
  const workflow = createSessionWorkflow(
    service as never,
    vault as never,
    registration as never,
    guard,
  );
  created.push(workflow);
  return { store, vault, service, guard, workflow, hasMarker: () => markerPresent };
}

test('a fresh install clears the stale credential, revokes it and starts signed out', async () => {
  const t = setup();
  await t.workflow.initialize();
  expect(t.vault.clear).toHaveBeenCalled();
  expect(t.store.write).toHaveBeenCalledTimes(1);
  expect(t.workflow.getState().status).toBe('signedOut');
  // The stale credential was never used to restore a session.
  expect(t.service.getCurrentSession).not.toHaveBeenCalled();
  await new Promise((resolve) => setImmediate(resolve));
  expect(t.service.refresh).toHaveBeenCalledWith(
    { refresh_token: 'stale-refresh-value' },
    expect.stringContaining('mobile-install-revoke'),
  );
  expect(t.service.signOut).toHaveBeenCalledWith('revoke-access-value');
});

test('an upgrade keeps the marker and restores normally', async () => {
  const t = setup({ marker: true });
  await t.workflow.initialize();
  expect(t.vault.clear).not.toHaveBeenCalled();
  expect(t.store.write).not.toHaveBeenCalled();
  expect(t.workflow.getState().status).toBe('signedIn');
  expect(t.service.signOut).not.toHaveBeenCalled();
});

test('a failed revoke still starts signed out', async () => {
  const t = setup();
  t.service.refresh.mockRejectedValue(new Error('offline'));
  const result = await t.guard();
  await expect(result.revoked).resolves.toBeUndefined();
  expect(t.service.signOut).not.toHaveBeenCalled();
  expect(t.hasMarker()).toBe(true);
});

test('launch does not wait for the revoke', async () => {
  const t = setup();
  t.service.refresh.mockReturnValue(new Promise(() => undefined));
  const result = await t.guard();
  expect(result.revoked).toBeDefined();
  expect(t.hasMarker()).toBe(true);
});

test('a fresh install with no stored credential just writes the marker', async () => {
  const t = setup({ staleCredential: false });
  const result = await t.guard();
  expect(result.revoked).toBeUndefined();
  expect(t.service.refresh).not.toHaveBeenCalled();
  expect(t.hasMarker()).toBe(true);
});

test('if the credential cannot be deleted the marker is not written, so the next launch retries', async () => {
  const t = setup({ clearOk: false });
  await t.guard();
  expect(t.store.write).not.toHaveBeenCalled();
  expect(t.service.refresh).not.toHaveBeenCalled();
});

test('an unreadable marker leaves the normal restore alone', async () => {
  const t = setup();
  (t.store.read as jest.Mock).mockRejectedValue(new Error('storage failed'));
  await t.guard();
  expect(t.vault.clear).not.toHaveBeenCalled();
});

test('the marker is written once, so the second launch restores normally', async () => {
  const t = setup();
  await t.guard();
  await t.guard();
  expect(t.store.write).toHaveBeenCalledTimes(1);
});
