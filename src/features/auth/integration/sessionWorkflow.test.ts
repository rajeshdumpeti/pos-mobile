import { ApiError } from '@/api';
import { createSessionWorkflow } from './sessionWorkflow';

const tokenResponse = () => ({
  access_token: 'opaque-access-value',
  refresh_token: 'opaque-refresh-value',
  token_type: 'Bearer' as const,
  access_expires_at: '2026-09-14T12:10:00Z',
  refresh_expires_at: '2026-09-21T12:00:00Z',
  account_id: '00000000-0000-4000-8000-000000000001',
  session_id: '00000000-0000-4000-8000-000000000002',
  onboarding_required: true,
});

// Every workflow a test creates is cleared afterwards, so no renewal timer outlives its test.
const created: Array<{ clear: () => Promise<void> }> = [];
afterEach(async () => {
  await Promise.all(created.splice(0).map((workflow) => workflow.clear()));
});

function setup(stored = false) {
  let refresh = stored ? 'stored-refresh-value' : undefined;
  let access: string | undefined;
  const vault = {
    commit: jest.fn(async (pair) => {
      access = pair.accessCredential;
      refresh = pair.refreshCredential;
      return { ok: true as const };
    }),
    rotate: jest.fn(async (pair) => {
      access = pair.accessCredential;
      refresh = pair.refreshCredential;
      return { ok: true as const };
    }),
    getAccessCredential: () => access,
    readRefreshForValidation: jest.fn(async () =>
      refresh
        ? ({ ok: true, status: 'available', refreshCredential: refresh } as const)
        : ({ ok: true, status: 'missing' } as const),
    ),
    clear: jest.fn(async () => {
      access = undefined;
      refresh = undefined;
      return { ok: true as const };
    }),
  };
  const service = {
    signIn: jest.fn(async () => tokenResponse()),
    refresh: jest.fn(async () => tokenResponse()),
    getCurrentSession: jest.fn(async () => ({
      account_id: tokenResponse().account_id,
      session_id: tokenResponse().session_id,
      display_name: 'POS Tester',
      onboarding_required: true,
    })),
    signOut: jest.fn(async () => undefined),
    signOutAll: jest.fn(async () => undefined),
  };
  const registration = {
    replaceVerificationContinuation: jest.fn(),
    clear: jest.fn(),
  };
  const workflow = createSessionWorkflow(service as never, vault as never, registration as never);
  created.push(workflow);
  return {
    workflow,
    service,
    vault,
    registration,
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test('verified sign-in commits secure credentials and publishes a token-free session', async () => {
  const { workflow, service, vault } = setup();
  let deliver: ((value: unknown) => void) | undefined;
  service.getCurrentSession.mockImplementationOnce(
    () => new Promise((resolve) => void (deliver = resolve)) as never,
  );
  await expect(workflow.signIn('person@example.test', 'user-entered-value')).resolves.toEqual({
    kind: 'authenticated',
  });
  expect(service.signIn).toHaveBeenCalledTimes(1);
  expect(vault.commit).toHaveBeenCalledTimes(1);
  // Signed in at once, without a name: the sign-in answer has none.
  expect(workflow.getState()).toEqual({
    status: 'signedIn',
    account: { accountId: tokenResponse().account_id, onboardingRequired: true },
  });
  expect(JSON.stringify(workflow.getState())).not.toMatch(/access|refresh|password/i);
  // Then the name arrives from the current session.
  deliver?.({
    account_id: tokenResponse().account_id,
    session_id: tokenResponse().session_id,
    display_name: 'POS Tester',
    onboarding_required: true,
  });
  await flush();
  expect(workflow.getState()).toEqual({
    status: 'signedIn',
    account: {
      accountId: tokenResponse().account_id,
      onboardingRequired: true,
      displayName: 'POS Tester',
    },
  });
  expect(service.getCurrentSession).toHaveBeenCalledTimes(1);
});

test('if the name cannot be fetched, sign-in still succeeds without it', async () => {
  const { workflow, service } = setup();
  service.getCurrentSession.mockRejectedValueOnce(new ApiError('network', 'offline'));
  await expect(workflow.signIn('person@example.test', 'user-entered-value')).resolves.toEqual({
    kind: 'authenticated',
  });
  await flush();
  expect(workflow.getState()).toEqual({
    status: 'signedIn',
    account: { accountId: tokenResponse().account_id, onboardingRequired: true },
  });
});

test('a name that arrives after sign-out is ignored', async () => {
  const { workflow, service } = setup();
  let deliver: ((value: unknown) => void) | undefined;
  service.getCurrentSession.mockImplementationOnce(
    () => new Promise((resolve) => void (deliver = resolve)) as never,
  );
  // Sign-in finishes while the name is still pending.
  await workflow.signIn('person@example.test', 'user-entered-value');
  expect(workflow.getState().status).toBe('signedIn');
  await workflow.clear();
  deliver?.({
    account_id: tokenResponse().account_id,
    session_id: tokenResponse().session_id,
    display_name: 'POS Tester',
    onboarding_required: true,
  });
  await flush();
  expect(workflow.getState()).toEqual({ status: 'signedOut' });
});

test('secure-storage failure clears partial session state and fails closed', async () => {
  const { workflow, vault } = setup();
  vault.commit.mockResolvedValueOnce({ ok: false, reason: 'writeFailed' } as never);
  await expect(workflow.signIn('person@example.test', 'user-entered-value')).rejects.toThrow(
    'Secure session storage is unavailable.',
  );
  expect(vault.clear).toHaveBeenCalled();
  expect(workflow.getState()).toEqual({ status: 'signedOut' });
});

test('unverified sign-in transfers only the continuation to transient registration state', async () => {
  const { workflow, service, registration, vault } = setup();
  service.signIn.mockResolvedValueOnce({
    code: 'email_not_verified',
    message: 'Email verification is required',
    request_id: 'safe-request',
    actions: ['verify_email'],
    verification_flow: {
      flow_token: 'opaque-flow-value',
      masked_email: 'p***@example.test',
      expires_at: '2026-09-14T12:30:00Z',
      resend_available_at: '2026-09-14T12:01:00Z',
    },
  } as never);
  await expect(workflow.signIn('person@example.test', 'user-entered-value')).resolves.toEqual({
    kind: 'verificationRequired',
  });
  expect(registration.replaceVerificationContinuation).toHaveBeenCalledTimes(1);
  expect(vault.commit).not.toHaveBeenCalled();
});

test('restoration and concurrent refresh use one rotation then current-session lookup', async () => {
  const { workflow, service } = setup(true);
  const first = workflow.initialize();
  const second = workflow.initialize();
  expect(first).toBe(second);
  await first;
  expect(service.refresh).toHaveBeenCalledTimes(1);
  expect(service.getCurrentSession).toHaveBeenCalledTimes(1);
  expect(workflow.getState().status).toBe('signedIn');
});

test('completed-account cold restoration publishes current authoritative shell eligibility', async () => {
  const { workflow, service } = setup(true);
  service.getCurrentSession.mockResolvedValueOnce({
    account_id: tokenResponse().account_id,
    session_id: tokenResponse().session_id,
    display_name: 'POS Tester',
    onboarding_required: false,
  });
  await workflow.initialize();
  expect(workflow.getState()).toEqual({
    status: 'signedIn',
    account: {
      accountId: tokenResponse().account_id,
      displayName: 'POS Tester',
      onboardingRequired: false,
    },
  });
});

test('stale restoration cannot overwrite a newer authenticated session', async () => {
  const { workflow, service, vault } = setup(true);
  let finishRead:
    ((value: Awaited<ReturnType<typeof vault.readRefreshForValidation>>) => void) | undefined;
  vault.readRefreshForValidation.mockImplementationOnce(
    () => new Promise((resolve) => void (finishRead = resolve)),
  );

  const restoration = workflow.initialize();
  await workflow.signIn('person@example.test', 'user-entered-value');
  finishRead?.({ ok: true, status: 'available', refreshCredential: 'stale-refresh-value' });
  await restoration;
  await flush();

  expect(service.refresh).not.toHaveBeenCalled();
  expect(vault.clear).not.toHaveBeenCalled();
  expect(workflow.getState()).toEqual({
    status: 'signedIn',
    account: {
      accountId: tokenResponse().account_id,
      onboardingRequired: true,
      displayName: 'POS Tester',
    },
  });
});

test('terminal refresh clears credentials while a network failure preserves them and the session', async () => {
  const terminal = setup(true);
  terminal.service.refresh.mockRejectedValueOnce(
    new ApiError('http', 'safe', { code: 'refresh_session_expired' }),
  );
  await expect(terminal.workflow.refresh()).rejects.toBeInstanceOf(ApiError);
  expect(terminal.vault.clear).toHaveBeenCalled();

  const recoverable = setup(true);
  recoverable.service.refresh.mockRejectedValueOnce(new ApiError('network', 'safe'));
  await expect(recoverable.workflow.refresh()).rejects.toBeInstanceOf(ApiError);
  expect(recoverable.vault.clear).not.toHaveBeenCalled();
  // Offline is never a reason to end the session: the state is left exactly as it was.
  expect(recoverable.workflow.getState()).toEqual({ status: 'restoring' });
});

test('ambiguous refresh retry reuses the same credential and idempotency key', async () => {
  const { workflow, service } = setup(true);
  service.refresh.mockRejectedValueOnce(new ApiError('network', 'safe'));
  await expect(workflow.refresh()).rejects.toBeInstanceOf(ApiError);
  await expect(workflow.refresh()).resolves.toBe(true);
  expect(service.refresh).toHaveBeenCalledTimes(2);
  expect(service.refresh.mock.calls[1]).toEqual(service.refresh.mock.calls[0]);
});

test('offline restoration preserves credentials and explicit retry reuses the refresh attempt', async () => {
  const { workflow, service, vault } = setup(true);
  service.refresh.mockRejectedValueOnce(new ApiError('network', 'safe'));
  await workflow.initialize();
  expect(workflow.getState()).toEqual({ status: 'restorationFailed', reason: 'offline' });
  expect(vault.clear).not.toHaveBeenCalled();
  await workflow.retryRestoration();
  expect(workflow.getState().status).toBe('signedIn');
  expect(service.refresh.mock.calls[1]).toEqual(service.refresh.mock.calls[0]);
});

test('logout clears locally even when the backend is unavailable', async () => {
  const { workflow, service, vault, registration } = setup();
  await workflow.signIn('person@example.test', 'user-entered-value');
  service.signOut.mockRejectedValueOnce(new ApiError('network', 'safe'));
  await expect(workflow.logout()).resolves.toBeUndefined();
  expect(vault.clear).toHaveBeenCalled();
  expect(registration.clear).toHaveBeenCalled();
  expect(workflow.getState()).toEqual({ status: 'signedOut' });
});

test('logout makes local state inaccessible before remote revocation finishes', async () => {
  const { workflow, service } = setup();
  await workflow.signIn('person@example.test', 'user-entered-value');
  let finish: ((value: undefined) => void) | undefined;
  service.signOut.mockImplementationOnce(
    () => new Promise<undefined>((resolve) => void (finish = resolve)),
  );
  const logout = workflow.logout();
  for (let turn = 0; turn < 5 && !finish; turn += 1) await Promise.resolve();
  expect(workflow.getState()).toEqual({ status: 'signedOut' });
  finish?.(undefined);
  await logout;
});

test('all-session logout reports remote confirmation without restoring local state', async () => {
  const confirmed = setup();
  await confirmed.workflow.signIn('person@example.test', 'user-entered-value');
  await expect(confirmed.workflow.logoutAll()).resolves.toBe(true);
  expect(confirmed.workflow.getState()).toEqual({ status: 'signedOut' });

  const unconfirmed = setup();
  await unconfirmed.workflow.signIn('person@example.test', 'user-entered-value');
  unconfirmed.service.signOutAll.mockRejectedValueOnce(new ApiError('network', 'safe'));
  await expect(unconfirmed.workflow.logoutAll()).resolves.toBe(false);
  expect(unconfirmed.workflow.getState()).toEqual({ status: 'signedOut' });
});

describe('silent renewal (AUTH-M1)', () => {
  const NOW = '2026-09-14T12:00:00Z';
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(NOW));
  });
  afterEach(() => jest.useRealTimers());
  const offline = () => new ApiError('network', 'The network is unavailable.');
  const terminal = (code: string) => new ApiError('http', 'x', { status: 401, code });

  test('renews a minute before the access token expires, without any caller', async () => {
    const { workflow, service } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    expect(service.refresh).not.toHaveBeenCalled();
    // Token expires at 12:10; renewal is due at 12:09.
    await jest.advanceTimersByTimeAsync(8 * 60_000 + 59_000);
    expect(service.refresh).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(2_000);
    expect(service.refresh).toHaveBeenCalledTimes(1);
    expect(workflow.getState().status).toBe('signedIn');
    workflow.clear();
  });

  test('renewIfNeeded renews only when under a minute remains', async () => {
    const { workflow, service } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    await expect(workflow.renewIfNeeded()).resolves.toBe(false);
    jest.setSystemTime(new Date('2026-09-14T12:09:30Z'));
    await expect(workflow.renewIfNeeded()).resolves.toBe(true);
    expect(service.refresh).toHaveBeenCalledTimes(1);
    workflow.clear();
  });

  test('a device clock that is ahead of the server never causes a renewal loop', async () => {
    const { workflow, service } = setup();
    jest.setSystemTime(new Date('2026-09-14T13:00:00Z'));
    await workflow.signIn('person@example.test', 'user-entered-value');
    await jest.advanceTimersByTimeAsync(60_000);
    expect(service.refresh.mock.calls.length).toBeLessThanOrEqual(4);
    workflow.clear();
  });

  test('three parallel 401s produce one refresh and all receive the new credential', async () => {
    const { workflow, service, vault } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    service.refresh.mockImplementationOnce(async () => ({
      ...tokenResponse(),
      access_token: 'renewed-access-value',
    }));
    const results = await Promise.all([
      workflow.renewAfterUnauthorized('opaque-access-value'),
      workflow.renewAfterUnauthorized('opaque-access-value'),
      workflow.renewAfterUnauthorized('opaque-access-value'),
    ]);
    expect(results).toEqual(Array(3).fill('renewed-access-value'));
    expect(service.refresh).toHaveBeenCalledTimes(1);
    expect(vault.getAccessCredential()).toBe('renewed-access-value');
    workflow.clear();
  });

  test('a late 401 that already has a newer credential does not refresh again', async () => {
    const { workflow, service } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    await expect(workflow.renewAfterUnauthorized('some-older-value')).resolves.toBe(
      'opaque-access-value',
    );
    expect(service.refresh).not.toHaveBeenCalled();
    workflow.clear();
  });

  test.each([
    'refresh_session_invalid',
    'refresh_session_expired',
    'refresh_session_replayed',
    'account_unavailable',
  ])('a terminal refresh failure (%s) signs out', async (code) => {
    const { workflow, service, vault } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    service.refresh.mockRejectedValueOnce(terminal(code));
    await expect(workflow.renewAfterUnauthorized('opaque-access-value')).resolves.toBeUndefined();
    expect(workflow.getState().status).toBe('signedOut');
    expect(vault.clear).toHaveBeenCalled();
  });

  test('access_token_expired during refresh is not terminal', async () => {
    const { workflow, service } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    service.refresh.mockRejectedValueOnce(terminal('access_token_expired'));
    await expect(workflow.renewAfterUnauthorized('opaque-access-value')).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(workflow.getState().status).toBe('signedIn');
    workflow.clear();
  });

  test('an offline renewal keeps the person signed in and retries with the same idempotency key', async () => {
    const { workflow, service } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    service.refresh.mockRejectedValueOnce(offline());
    await expect(workflow.renewAfterUnauthorized('opaque-access-value')).rejects.toMatchObject({
      category: 'network',
    });
    expect(workflow.getState().status).toBe('signedIn');
    // The token is nearly expired; the timer retries on its own once the network is back.
    jest.setSystemTime(new Date('2026-09-14T12:09:30Z'));
    await jest.advanceTimersByTimeAsync(30_000);
    expect(service.refresh).toHaveBeenCalledTimes(2);
    const keys = (service.refresh.mock.calls as unknown as [unknown, string][]).map(
      (call) => call[1],
    );
    expect(keys[1]).toBe(keys[0]);
    expect(workflow.getState().status).toBe('signedIn');
    workflow.clear();
  });

  test('starting offline with stored credentials opens the app as the last known account and renews later', async () => {
    const { workflow, service, vault } = setup(true);
    const account = { accountId: tokenResponse().account_id, onboardingRequired: false };
    vault.readRefreshForValidation.mockImplementation(
      async () =>
        ({
          ok: true,
          status: 'available',
          refreshCredential: 'stored-refresh-value',
          account,
        }) as never,
    );
    service.refresh.mockRejectedValueOnce(offline());
    const renewed = jest.fn();
    workflow.subscribeRenewed(renewed);
    await workflow.initialize();
    expect(workflow.getState()).toEqual({ status: 'signedIn', account });
    expect(renewed).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(service.refresh).toHaveBeenCalledTimes(2);
    expect(renewed).toHaveBeenCalledTimes(1);
    workflow.clear();
  });

  test('starting offline without a stored account still reports a restoration failure', async () => {
    const { workflow, service } = setup(true);
    service.refresh.mockRejectedValueOnce(offline());
    await workflow.initialize();
    expect(workflow.getState()).toEqual({ status: 'restorationFailed', reason: 'offline' });
  });

  test('sign-in and rotation store the account for an offline start', async () => {
    const { workflow, vault } = setup();
    await workflow.signIn('person@example.test', 'user-entered-value');
    expect(vault.commit).toHaveBeenCalledWith(expect.anything(), {
      accountId: tokenResponse().account_id,
      onboardingRequired: true,
    });
    await workflow.refresh();
    expect(vault.rotate).toHaveBeenCalledWith(expect.anything(), {
      accountId: tokenResponse().account_id,
      onboardingRequired: true,
    });
    workflow.clear();
  });
});

test('a new name shows at once, and only while someone is signed in', async () => {
  const { workflow } = setup();
  workflow.rename('Nobody');
  expect(workflow.getState().status).not.toBe('signedIn');
  await workflow.signIn('person@example.test', 'user-entered-value');
  await flush();
  workflow.rename('Maya Lee');
  expect(workflow.getState()).toMatchObject({
    status: 'signedIn',
    account: { accountId: tokenResponse().account_id, displayName: 'Maya Lee' },
  });
});
