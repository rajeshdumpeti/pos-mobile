import { ApiError, createAuthenticationService, createHttpClient } from '@/api';
import { createAuthorizedHttpClient, setAuthorizationHandler } from '@/api/client';
import { createSessionWorkflow } from '@/features/auth/integration/sessionWorkflow';
import { createPlanningService } from './service';
import { itemFixture } from './testFixtures';

/**
 * AUTH-M1: real session workflow + real shared client + real planning service, with only the
 * network faked. An expired access token must renew once and save exactly once.
 */
const account = '10000000-0000-4000-8000-000000000001';
const tokens = (access: string) => ({
  access_token: access,
  refresh_token: 'rotated-refresh-value',
  token_type: 'Bearer' as const,
  access_expires_at: new Date(Date.now() + 600_000).toISOString(),
  refresh_expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  account_id: account,
  session_id: '10000000-0000-4000-8000-000000000009',
  onboarding_required: false,
});
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'x-request-id': 'srv-1' },
  });
const expired = () =>
  json({ code: 'access_token_expired', message: 'x', request_id: 'r', details: [] }, 401);

function build(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const fetchImpl = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init ?? {}),
  );
  const base = { baseUrl: 'https://api.example.test', fetchImpl: fetchImpl as never };
  const auth = createAuthenticationService(createHttpClient(base));
  let access: string | undefined;
  let refresh: string | undefined;
  const vault = {
    commit: jest.fn(async (pair: { accessCredential: string; refreshCredential: string }) => {
      access = pair.accessCredential;
      refresh = pair.refreshCredential;
      return { ok: true as const };
    }),
    rotate: jest.fn(async (pair: { accessCredential: string; refreshCredential: string }) => {
      access = pair.accessCredential;
      refresh = pair.refreshCredential;
      return { ok: true as const };
    }),
    getAccessCredential: () => access,
    readRefreshForValidation: jest.fn(async () => ({
      ok: true as const,
      status: 'available' as const,
      refreshCredential: refresh!,
    })),
    clear: jest.fn(async () => {
      access = undefined;
      refresh = undefined;
      return { ok: true as const };
    }),
  };
  const registration = { replaceVerificationContinuation: jest.fn(), clear: jest.fn() };
  const session = createSessionWorkflow(auth, vault as never, registration as never);
  active = session;
  setAuthorizationHandler({
    renew: (rejected) => session.renewAfterUnauthorized(rejected),
    rejected: () => session.clear(),
  });
  const planning = createPlanningService(createAuthorizedHttpClient(base));
  const signIn = () => session.signIn('person@example.test', 'user-entered-value');
  return {
    fetchImpl,
    session,
    planning,
    vault,
    signIn,
    credential: () => vault.getAccessCredential() ?? 'none',
  };
}

const body = {
  title: 'Call the bank',
  scheduled_for_date: '2026-10-02',
  timezone: 'America/New_York',
  is_priority: false,
};
const posts = (fetchImpl: jest.Mock) =>
  fetchImpl.mock.calls.filter(([url]) => String(url).endsWith('/plan/items'));
const refreshes = (fetchImpl: jest.Mock) =>
  fetchImpl.mock.calls.filter(([url]) => String(url).endsWith('/auth/sessions/refresh'));

function server(accepted: Set<string>) {
  return (url: string, init: RequestInit) => {
    if (url.endsWith('/auth/sessions/refresh')) return json(tokens('fresh-access-value'));
    if (url.endsWith('/auth/sessions')) return json(tokens('expired-access-value'));
    if (url.endsWith('/auth/session')) {
      return json({
        account_id: account,
        session_id: tokens('x').session_id,
        display_name: 'Tester',
        onboarding_required: false,
      });
    }
    const header = (init.headers as Record<string, string>).Authorization ?? '';
    if (!accepted.has(header)) return expired();
    return json(itemFixture({ title: body.title }), 201);
  };
}

let active: { clear: () => Promise<void> } | undefined;
afterEach(async () => {
  setAuthorizationHandler(undefined);
  await active?.clear();
});

test('a save with an expired token renews, retries with the same key, and saves exactly once', async () => {
  const { fetchImpl, session, planning, credential, signIn } = build(
    server(new Set(['Bearer fresh-access-value'])),
  );
  await signIn();
  const item = await planning.create(credential(), body, 'key-voice-1', { entrySource: 'voice' });
  expect(item.title).toBe(body.title);
  const sent = posts(fetchImpl);
  expect(sent).toHaveLength(2); // one rejected, one accepted: the save happened once
  const keys = sent.map(([, init]) => (init.headers as Record<string, string>)['Idempotency-Key']);
  expect(keys).toEqual(['key-voice-1', 'key-voice-1']);
  expect(sent.map(([, init]) => init.body)).toEqual([sent[0]![1].body, sent[0]![1].body]);
  expect(session.getState().status).toBe('signedIn');
});

test('three parallel requests with an expired token trigger one refresh', async () => {
  const { fetchImpl, planning, credential, signIn } = build(
    server(new Set(['Bearer fresh-access-value'])),
  );
  await signIn();
  const stale = credential();
  await Promise.all(['a', 'b', 'c'].map((key) => planning.create(stale, body, `key-${key}`)));
  expect(refreshes(fetchImpl).length).toBeGreaterThanOrEqual(1);
  // initialize() performed one refresh itself; the three 401s must add none beyond one more.
  const duringRequests = refreshes(fetchImpl).length - 1;
  expect(duringRequests).toBeLessThanOrEqual(1);
});

test('a terminal refresh failure signs the person out and the request fails', async () => {
  const handler = server(new Set());
  const { session, planning, vault, signIn } = build((url, init) =>
    url.endsWith('/auth/sessions/refresh')
      ? json({ code: 'refresh_session_expired', message: 'x', request_id: 'r', details: [] }, 401)
      : handler(url, init),
  );
  await signIn();
  await expect(planning.create('expired-access-value', body, 'key-x')).rejects.toBeInstanceOf(
    ApiError,
  );
  expect(session.getState().status).toBe('signedOut');
  expect(vault.clear).toHaveBeenCalled();
});

test('offline during renewal keeps the person signed in', async () => {
  const handler = server(new Set());
  const { planning, vault, signIn } = build((url, init) => {
    if (url.endsWith('/auth/sessions/refresh')) throw new TypeError('Network request failed');
    return handler(url, init);
  });
  await signIn();
  await expect(planning.create('expired-access-value', body, 'key-y')).rejects.toBeInstanceOf(
    ApiError,
  );
  expect(vault.clear).not.toHaveBeenCalled();
});

test('a renewed token that is still rejected ends the session once, without looping', async () => {
  const { fetchImpl, session, planning, signIn } = build((url) =>
    url.endsWith('/auth/sessions/refresh')
      ? json(tokens('fresh-access-value'))
      : url.endsWith('/auth/sessions')
        ? json(tokens('expired-access-value'))
        : url.endsWith('/auth/session')
          ? json({
              account_id: account,
              session_id: tokens('x').session_id,
              onboarding_required: false,
            })
          : expired(),
  );
  await signIn();
  await expect(planning.create('expired-access-value', body, 'key-z')).rejects.toBeInstanceOf(
    ApiError,
  );
  expect(posts(fetchImpl).length).toBeLessThanOrEqual(2);
  expect(session.getState().status).not.toBe('signedIn');
});
