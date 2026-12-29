import { ApiError } from './apiError';
import { createHttpClient } from './httpClient';
const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-request-id': 'server-1',
  },
) => new Response(JSON.stringify(body), { status, headers });
test('constructs safe JSON requests and omits undefined fields', async () => {
  const fetcher = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    json({ ok: true }),
  );
  const request = createHttpClient({
    baseUrl: 'https://api.example.test',
    fetchImpl: fetcher,
    requestIdFactory: () => 'generated-1',
  });
  await expect(
    request({
      path: '/api/v1/auth/sessions',
      method: 'POST',
      body: { email: 'a@example.test', optional: undefined },
      expectedStatuses: [200],
      requestId: 'caller-1',
      credential: 'access',
    }),
  ).resolves.toEqual({ ok: true });
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, init] = fetcher.mock.calls[0]!;
  expect(init).toBeDefined();
  expect(url).toBe('https://api.example.test/api/v1/auth/sessions');
  expect(init!.headers).toEqual(
    expect.objectContaining({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Request-ID': 'caller-1',
      Authorization: 'Bearer access',
    }),
  );
  expect(init!.body).toBe('{"email":"a@example.test"}');
  expect(init!.credentials).toBe('omit');
  expect(init!.redirect).toBe('error');
});
test('replaces invalid request IDs and rejects credential injection and paths', async () => {
  const fetcher = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => json({}));
  const request = createHttpClient({
    baseUrl: 'https://api.example.test',
    fetchImpl: fetcher,
    requestIdFactory: () => 'safe-1',
  });
  await request({ path: '/health', method: 'GET', expectedStatuses: [200], requestId: 'bad id' });
  expect(fetcher.mock.calls[0]![1]!.headers).toEqual(
    expect.objectContaining({ 'X-Request-ID': 'safe-1' }),
  );
  await expect(
    request({
      path: '/api/v1/auth/session',
      method: 'GET',
      expectedStatuses: [200],
      credential: 'bad\ntoken',
    }),
  ).rejects.toMatchObject({ category: 'configuration' });
  await expect(
    request({ path: 'https://evil.test', method: 'GET', expectedStatuses: [200] }),
  ).rejects.toBeInstanceOf(ApiError);
});
test('handles JSON, 204, backend errors and invalid content safely', async () => {
  const responses = [
    new Response(null, { status: 204 }),
    json(
      {
        code: 'rate_limited',
        request_id: 'req-1',
        retry_after_seconds: 30,
        retry_at: '2026-09-15T12:00:30Z',
        actions: ['verify_email', 'untrusted_action'],
        details: [{ field: 'email', message: 'Invalid' }],
        raw: 'secret',
      },
      429,
      {
        'content-type': 'application/json',
        'x-request-id': 'server-1',
        'retry-after': '45',
      },
    ),
    new Response('<html>secret</html>', { status: 502, headers: { 'content-type': 'text/html' } }),
  ];
  const request = createHttpClient({
    baseUrl: 'https://api.example.test',
    fetchImpl: jest.fn(async () => responses.shift()!),
    requestIdFactory: () => 'id-1',
  });
  await expect(
    request({ path: '/api/v1/auth/session', method: 'DELETE', expectedStatuses: [204] }),
  ).resolves.toBeUndefined();
  await expect(
    request({ path: '/api/v1/auth/sessions', method: 'POST', expectedStatuses: [200] }),
  ).rejects.toMatchObject({
    category: 'http',
    metadata: {
      status: 429,
      code: 'rate_limited',
      requestId: 'req-1',
      retryAfterSeconds: 45,
      retryAt: '2026-09-15T12:00:30Z',
      actions: ['verify_email'],
    },
  });
  const error = await request({ path: '/health', method: 'GET', expectedStatuses: [200] }).catch(
    (e) => e,
  );
  expect(error).toMatchObject({ category: 'invalidResponse' });
  expect(JSON.stringify(error)).not.toContain('secret');
});
test('distinguishes timeout, cancellation and network without retry', async () => {
  jest.useFakeTimers();
  const never = jest.fn(
    (_u: unknown, init?: RequestInit) =>
      new Promise((_r, reject) =>
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('Aborted', 'AbortError')),
        ),
      ),
  );
  const request = createHttpClient({
    baseUrl: 'https://api.example.test',
    fetchImpl: never as typeof fetch,
    requestIdFactory: () => 'id-1',
  });
  const timed = request({ path: '/health', method: 'GET', expectedStatuses: [200], timeoutMs: 5 });
  const timedExpectation = expect(timed).rejects.toMatchObject({ category: 'timeout' });
  await jest.advanceTimersByTimeAsync(5);
  await timedExpectation;
  expect(never).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
  const controller = new AbortController();
  controller.abort();
  await expect(
    request({ path: '/health', method: 'GET', expectedStatuses: [200], signal: controller.signal }),
  ).rejects.toMatchObject({ category: 'cancelled' });
  const offline = createHttpClient({
    baseUrl: 'https://api.example.test',
    fetchImpl: jest.fn(async () => {
      throw new TypeError('network');
    }),
  });
  await expect(
    offline({ path: '/health', method: 'GET', expectedStatuses: [200] }),
  ).rejects.toMatchObject({ category: 'network' });
});

describe('VOICE-M4 entry source and features path', () => {
  const create = () => {
    const fetcher = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      json({ ok: true }, 201),
    );
    const request = createHttpClient({
      baseUrl: 'https://api.example.test',
      fetchImpl: fetcher,
      requestIdFactory: () => 'generated-1',
    });
    return { fetcher, request };
  };

  test('allows GET /api/v1/features', async () => {
    const { fetcher, request } = create();
    await request({
      path: '/api/v1/features',
      method: 'GET',
      credential: 'access',
      expectedStatuses: [201],
    });
    expect(fetcher.mock.calls[0]![0]).toBe('https://api.example.test/api/v1/features');
  });

  test.each(['manual', 'quick_log', 'voice'] as const)(
    'sends X-POS-Entry-Source %s on create',
    async (entrySource) => {
      const { fetcher, request } = create();
      await request({
        path: '/api/v1/plan/items',
        method: 'POST',
        body: { title: 'x' },
        credential: 'access',
        idempotencyKey: 'plan-key-1',
        entrySource,
        expectedStatuses: [201],
      });
      expect(fetcher.mock.calls[0]![1]!.headers).toEqual({
        Accept: 'application/json',
        'X-Request-ID': 'generated-1',
        'Content-Type': 'application/json',
        Authorization: 'Bearer access',
        'Idempotency-Key': 'plan-key-1',
        'X-POS-Entry-Source': entrySource,
      });
    },
  );

  test('adds no header when no entry source is given', async () => {
    const { fetcher, request } = create();
    await request({
      path: '/api/v1/plan/items',
      method: 'POST',
      body: { title: 'x' },
      credential: 'access',
      idempotencyKey: 'plan-key-1',
      expectedStatuses: [201],
    });
    expect(fetcher.mock.calls[0]![1]!.headers).not.toHaveProperty('X-POS-Entry-Source');
  });

  test('rejects an entry source anywhere but plan-item creation or with an unknown value', async () => {
    const { fetcher, request } = create();
    await expect(
      request({
        path: '/api/v1/today',
        method: 'GET',
        query: { timezone: 'UTC' },
        entrySource: 'voice',
        expectedStatuses: [200],
      }),
    ).rejects.toMatchObject({ category: 'configuration' });
    await expect(
      request({
        path: '/api/v1/plan/items',
        method: 'POST',
        body: {},
        entrySource: 'robot' as never,
        expectedStatuses: [201],
      }),
    ).rejects.toMatchObject({ category: 'configuration' });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('authorizer (AUTH-M1)', () => {
  const unauthorized = () =>
    json({ code: 'access_token_expired', message: 'x', request_id: 'r', details: [] }, 401);
  const build = (
    responses: Response[],
    authorizer: Parameters<typeof createHttpClient>[0]['authorizer'],
  ) => {
    const fetcher = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      responses.shift()!,
    );
    const request = createHttpClient({
      baseUrl: 'https://api.example.test',
      fetchImpl: fetcher,
      authorizer,
    });
    return { fetcher, request };
  };
  const post = {
    path: '/api/v1/plan/items',
    method: 'POST' as const,
    body: { title: 'x' },
    expectedStatuses: [201],
    credential: 'old',
    idempotencyKey: 'key-1',
  };

  test('401 renews once and repeats the identical request with the new credential', async () => {
    const authorizer = { renew: jest.fn(async () => 'new'), rejected: jest.fn() };
    const { fetcher, request } = build([unauthorized(), json({ ok: true }, 201)], authorizer);
    await expect(request(post)).resolves.toEqual({ ok: true });
    expect(authorizer.renew).toHaveBeenCalledWith('old');
    expect(fetcher).toHaveBeenCalledTimes(2);
    const [first, second] = fetcher.mock.calls.map((call) => call[1]!);
    expect(second!.body).toBe(first!.body);
    expect((second!.headers as Record<string, string>)['Idempotency-Key']).toBe('key-1');
    expect((second!.headers as Record<string, string>).Authorization).toBe('Bearer new');
    expect(authorizer.rejected).not.toHaveBeenCalled();
  });

  test('a retry that is rejected again reports the session as rejected and does not loop', async () => {
    const authorizer = { renew: jest.fn(async () => 'new'), rejected: jest.fn() };
    const { fetcher, request } = build([unauthorized(), unauthorized()], authorizer);
    await expect(request(post)).rejects.toBeInstanceOf(ApiError);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(authorizer.rejected).toHaveBeenCalledTimes(1);
  });

  test('no renewed credential means the original 401 and no retry', async () => {
    const authorizer = { renew: jest.fn(async () => undefined), rejected: jest.fn() };
    const { fetcher, request } = build([unauthorized()], authorizer);
    await expect(request(post)).rejects.toMatchObject({ metadata: { status: 401 } });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('a renewal network failure propagates and does not retry', async () => {
    const authorizer = {
      renew: jest.fn(async () => {
        throw new ApiError('network', 'The network is unavailable.');
      }),
      rejected: jest.fn(),
    };
    const { fetcher, request } = build([unauthorized()], authorizer);
    await expect(request(post)).rejects.toMatchObject({ category: 'network' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(authorizer.rejected).not.toHaveBeenCalled();
  });

  test('does nothing without a credential or for non-401 errors', async () => {
    const authorizer = { renew: jest.fn(async () => 'new'), rejected: jest.fn() };
    const a = build([unauthorized()], authorizer);
    await expect(a.request({ ...post, credential: undefined })).rejects.toBeInstanceOf(ApiError);
    const b = build(
      [json({ code: 'forbidden', message: 'x', request_id: 'r', details: [] }, 403)],
      authorizer,
    );
    await expect(b.request(post)).rejects.toBeInstanceOf(ApiError);
    expect(authorizer.renew).not.toHaveBeenCalled();
  });
});

describe('unreachable server (VOICE-M6)', () => {
  test.each([
    ['a plain Error', () => new Error('Network request failed')],
    ['a non-Error value', () => 'connection refused'],
    ['a TypeError', () => new TypeError('Network request failed')],
  ])('a fetch that rejects with %s is a network failure', async (_name, make) => {
    const request = createHttpClient({
      baseUrl: 'https://api.example.test',
      fetchImpl: jest.fn(async () => {
        throw make();
      }) as never,
    });
    await expect(
      request({ path: '/health', method: 'GET', expectedStatuses: [200] }),
    ).rejects.toMatchObject({ category: 'network' });
  });
  test('a failure after the server answered is still unexpected, not network', async () => {
    const broken = {
      status: 200,
      get headers(): Headers {
        throw new Error('boom');
      },
    } as unknown as Response;
    const request = createHttpClient({
      baseUrl: 'https://api.example.test',
      fetchImpl: jest.fn(async () => broken) as never,
    });
    await expect(
      request({ path: '/health', method: 'GET', expectedStatuses: [200] }),
    ).rejects.toMatchObject({ category: 'unexpected' });
  });
});

describe('Profile paths', () => {
  test('allows its five calls and nothing next to them', async () => {
    const fetcher = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => json({}));
    const request = createHttpClient({ baseUrl: 'https://api.example.test', fetchImpl: fetcher });
    const get = (path: string) =>
      request({ path: `/api/v1/account${path}`, method: 'GET', expectedStatuses: [200] });
    for (const path of ['/timezone', '/profile', '/password', '/deletion', '/deletion-summary'])
      await get(path);
    for (const path of ['', '/profile/other', '/deletions', '/email'])
      await expect(get(path)).rejects.toMatchObject({ category: 'configuration' });
    expect(fetcher).toHaveBeenCalledTimes(5);
  });
  test.each([
    [4, 4],
    [0, undefined],
    ['4', undefined],
  ])('tries left %p is read as %p', async (sent, read) => {
    const request = createHttpClient({
      baseUrl: 'https://api.example.test',
      fetchImpl: async () =>
        json({ code: 'password_incorrect', request_id: 'server-1', tries_left: sent }, 403),
    });
    await expect(
      request({ path: '/api/v1/account/deletion', method: 'POST', expectedStatuses: [204] }),
    ).rejects.toMatchObject({ metadata: { code: 'password_incorrect', triesLeft: read } });
  });
});
