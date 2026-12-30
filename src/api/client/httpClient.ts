import { ApiError } from './apiError';
export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
/** Content-free origin of a create request. Diagnostic only; the server never rejects it. */
export type EntrySource = 'manual' | 'quick_log' | 'voice';
const entrySources: readonly EntrySource[] = ['manual', 'quick_log', 'voice'];
export type HttpRequest<TBody = never> = {
  path: string;
  method: HttpMethod;
  body?: TBody;
  expectedStatuses: readonly number[];
  requestId?: string;
  credential?: string;
  idempotencyKey?: string;
  entrySource?: EntrySource;
  query?: Readonly<{
    timezone?: string;
    selected_date?: string;
    /** Only for reading the food of some days. */
    start_date?: string;
    end_date?: string;
    limit?: number;
    cursor?: string;
    source?: 'all' | 'today' | 'plan';
    /** Only for deleting a plan item or the workout plan: DELETE carries no body. */
    expected_version?: number;
  }>;
  signal?: AbortSignal;
  timeoutMs?: number;
};
type FetchLike = typeof fetch;
const requestIdPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const allowedPath =
  /^\/(?:api\/v1\/(?:auth|onboarding)(?:\/|$)|api\/v1\/account\/(?:timezone|profile|password|deletion|deletion-summary)$|api\/v1\/notifications(?:\/unread-count|\/read-all|\/[0-9a-f-]{36}\/read)?$|api\/v1\/today(?:\/board)?$|api\/v1\/features$|api\/v1\/plan$|api\/v1\/plan\/items(?:\/[0-9a-f-]{36}(?:\/(?:complete|reopen))?)?$|api\/v1\/water(?:\/days\/\d{4}-\d{2}-\d{2})?$|api\/v1\/food(?:\/settings|\/entries(?:\/[0-9a-f-]{36})?|\/own-foods\/[0-9a-f-]{36}|\/meals\/[0-9a-f-]{36}|\/products\/search)?$|api\/v1\/workout(?:\/plan|\/days(?:\/\d{4}-\d{2}-\d{2}\/(?:rest-note|setup))?|\/next-targets\/[a-z][a-z0-9_]{0,63}|\/workouts(?:\/[0-9a-f-]{36})?)?$|api\/v1\/focus(?:\/rounds\/[0-9a-f-]{36})?$|api\/v1\/review\/(?:(?:weeks|days)\/\d{4}-\d{2}-\d{2}|observations\/[a-z][a-z_]{0,31})$|api\/v1\/programs(?:\/[0-9a-f-]{36}(?:\/(?:pause|resume|end)|\/days\/\d{4}-\d{2}-\d{2}|\/weeks\/\d{1,2})?)?$|health$)/i;
/** One plan item, deleted by its version. */
const deletablePath = /^\/api\/v1\/plan\/items\/[0-9a-f-]{36}$/i;
function authorization(credential?: string) {
  if (credential === undefined) return undefined;
  if (!credential || /[\r\n\s]/.test(credential))
    throw new ApiError('configuration', 'The access credential is malformed.');
  return `Bearer ${credential}`;
}
function safeEnvelope(value: unknown) {
  if (!value || typeof value !== 'object') return {};
  const v = value as Record<string, unknown>;
  const requestId =
    typeof v.request_id === 'string' && requestIdPattern.test(v.request_id)
      ? v.request_id
      : undefined;
  const code =
    typeof v.code === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(v.code) ? v.code : undefined;
  const retry =
    typeof v.retry_after_seconds === 'number' &&
    Number.isInteger(v.retry_after_seconds) &&
    v.retry_after_seconds >= 1 &&
    v.retry_after_seconds <= 3600
      ? v.retry_after_seconds
      : undefined;
  const retryAt =
    typeof v.retry_at === 'string' &&
    v.retry_at.length <= 64 &&
    Number.isFinite(Date.parse(v.retry_at))
      ? v.retry_at
      : undefined;
  const actions = Array.isArray(v.actions)
    ? v.actions.filter(
        (action): action is string =>
          typeof action === 'string' &&
          ['verify_email', 'refresh_registration_policy', 'sign_in', 'forgot_password'].includes(
            action,
          ),
      )
    : undefined;
  const fields = Array.isArray(v.details)
    ? v.details.flatMap((d) => {
        if (!d || typeof d !== 'object') return [];
        const x = d as Record<string, unknown>;
        return typeof x.field === 'string' && typeof x.message === 'string'
          ? [{ field: x.field.slice(0, 128), message: x.message.slice(0, 256) }]
          : [];
      })
    : undefined;
  // Only with password_incorrect: how many tries are left.
  const triesLeft =
    typeof v.tries_left === 'number' && Number.isInteger(v.tries_left) && v.tries_left >= 1
      ? v.tries_left
      : undefined;
  return { requestId, code, retryAfterSeconds: retry, retryAt, actions, fields, triesLeft };
}
/**
 * How an authenticated request recovers from a 401 (AUTH-M1). One shared implementation, so
 * no feature signs the person out on its own.
 */
export type AuthorizationHandler = {
  /**
   * Called once with the credential a 401 just rejected. Resolves a usable credential (a
   * renewal shared by all callers), or undefined when the session has ended. Rejects with the
   * renewal's own network or timeout error, which never ends the session.
   */
  renew(rejectedCredential: string): Promise<string | undefined>;
  /** The renewed credential was rejected as well: the session is not usable. */
  rejected(): Promise<void> | void;
};

const isUnauthorized = (error: unknown) =>
  error instanceof ApiError && error.category === 'http' && error.metadata.status === 401;

export function createHttpClient({
  baseUrl,
  fetchImpl = fetch,
  requestIdFactory = () => `mobile-${Date.now().toString(36)}`,
  authorizer,
}: {
  baseUrl: string;
  fetchImpl?: FetchLike;
  requestIdFactory?: () => string;
  authorizer?: AuthorizationHandler;
}) {
  async function send<TResponse, TBody = never>(input: HttpRequest<TBody>): Promise<TResponse> {
    if (!allowedPath.test(input.path) || input.path.includes('?') || input.path.includes('://'))
      throw new ApiError('configuration', 'The API path is not allowed.');
    const requestId =
      input.requestId && requestIdPattern.test(input.requestId)
        ? input.requestId
        : requestIdFactory();
    if (!requestIdPattern.test(requestId))
      throw new ApiError('configuration', 'Unable to create a valid request identifier.');
    const auth = authorization(input.credential);
    const keyPattern =
      input.path === '/api/v1/plan/items' ? /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/ : requestIdPattern;
    if (input.idempotencyKey && !keyPattern.test(input.idempotencyKey))
      throw new ApiError('configuration', 'The idempotency key is malformed.');
    if (
      input.entrySource !== undefined &&
      (input.path !== '/api/v1/plan/items' ||
        input.method !== 'POST' ||
        !entrySources.includes(input.entrySource))
    )
      throw new ApiError('configuration', 'The entry source is not allowed.');
    let query = '';
    if (input.query !== undefined) {
      const q = input.query;
      const plan = input.path === '/api/v1/plan';
      const inbox = input.path === '/api/v1/notifications';
      const count = input.path === '/api/v1/notifications/unread-count';
      const programs = input.path.startsWith('/api/v1/programs');
      const water = input.path === '/api/v1/water';
      const food = input.path === '/api/v1/food';
      const foodDays = input.path === '/api/v1/food/entries' && input.method === 'GET';
      const workout = input.path === '/api/v1/workout';
      const focus = input.path === '/api/v1/focus';
      const review = input.path.startsWith('/api/v1/review/weeks/');
      const workoutPlan = input.path === '/api/v1/workout/plan' && input.method === 'DELETE';
      const workoutList = input.path === '/api/v1/workout/workouts' && input.method === 'GET';
      const nextTarget =
        input.path.startsWith('/api/v1/workout/next-targets/') && input.method === 'DELETE';
      const itemDelete = input.method === 'DELETE' && deletablePath.test(input.path);
      if (
        (!plan &&
          !inbox &&
          !count &&
          !programs &&
          !water &&
          !food &&
          !foodDays &&
          !workout &&
          !focus &&
          !review &&
          !workoutPlan &&
          !workoutList &&
          !nextTarget &&
          !itemDelete &&
          input.path !== '/api/v1/today/board' &&
          input.path !== '/api/v1/today') ||
        (input.method !== 'GET' && !workoutPlan && !nextTarget && !itemDelete) ||
        Object.keys(q).some(
          (key) =>
            !(
              plan
                ? ['timezone', 'selected_date', 'limit', 'cursor']
                : inbox
                  ? ['timezone', 'source', 'limit', 'cursor']
                  : count
                    ? ['source']
                    : itemDelete
                      ? ['expected_version']
                      : workoutPlan
                        ? ['timezone', 'expected_version']
                        : workoutList
                          ? ['limit', 'cursor']
                          : foodDays
                            ? ['start_date', 'end_date']
                            : ['timezone']
            ).includes(key),
        ) ||
        (!count &&
          !itemDelete &&
          !workoutList &&
          !foodDays &&
          (typeof q.timezone !== 'string' || !q.timezone || q.timezone.length > 128)) ||
        (foodDays &&
          [q.start_date, q.end_date].some(
            (day) => typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day),
          )) ||
        (q.source !== undefined && !['all', 'today', 'plan'].includes(q.source)) ||
        (plan &&
          (typeof q.selected_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(q.selected_date))) ||
        ((workoutPlan || itemDelete) &&
          (!Number.isInteger(q.expected_version) || q.expected_version! < 1)) ||
        (q.limit !== undefined && (!Number.isInteger(q.limit) || q.limit < 1 || q.limit > 100)) ||
        (q.cursor !== undefined &&
          (typeof q.cursor !== 'string' || !q.cursor || q.cursor.length > 1024))
      )
        throw new ApiError('configuration', 'The API query is not allowed.');
      query =
        '?' +
        Object.entries(q)
          .filter(([, v]) => v !== undefined)
          .map(([key, v]) => `${key}=${encodeURIComponent(String(v))}`)
          .join('&');
    }
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort();
    input.signal?.addEventListener('abort', onAbort, { once: true });
    if (input.signal?.aborted) controller.abort();
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, input.timeoutMs ?? 15000);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Request-ID': requestId,
    };
    if (input.body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) headers.Authorization = auth;
    if (input.idempotencyKey) headers['Idempotency-Key'] = input.idempotencyKey;
    if (input.entrySource) headers['X-POS-Entry-Source'] = input.entrySource;
    // Until fetch has produced a response, any failure that is not an abort means the server could
    // not be reached. React Native does not always reject with a TypeError (VOICE-M6 device test).
    let reachedServer = false;
    try {
      if (input.signal?.aborted) throw new ApiError('cancelled', 'The API request was cancelled.');
      const response = await fetchImpl(`${baseUrl}${input.path}${query}`, {
        method: input.method,
        headers,
        body: input.body === undefined ? undefined : JSON.stringify(input.body),
        signal: controller.signal,
        redirect: 'error',
        credentials: 'omit',
      });
      reachedServer = true;
      const responseRequestId = response.headers.get('x-request-id');
      const validHeaderId =
        responseRequestId && requestIdPattern.test(responseRequestId)
          ? responseRequestId
          : undefined;
      const empty = response.status === 204 || response.headers.get('content-length') === '0';
      const contentType = response.headers.get('content-type') ?? '';
      let data: unknown;
      if (!empty) {
        if (!contentType.toLowerCase().includes('application/json'))
          throw new ApiError('invalidResponse', 'The server returned an unsupported response.', {
            status: response.status,
            requestId: validHeaderId,
          });
        try {
          data = await response.json();
        } catch {
          throw new ApiError('invalidResponse', 'The server returned an invalid response.', {
            status: response.status,
            requestId: validHeaderId,
          });
        }
      }
      if (!input.expectedStatuses.includes(response.status)) {
        const safe = safeEnvelope(data);
        const retryHeader = response.headers.get('retry-after');
        const headerSeconds =
          retryHeader && /^\d{1,4}$/.test(retryHeader) ? Number(retryHeader) : undefined;
        const retryAfterSeconds =
          headerSeconds !== undefined && headerSeconds >= 1 && headerSeconds <= 3600
            ? headerSeconds
            : safe.retryAfterSeconds;
        throw new ApiError('http', 'The API request was not accepted.', {
          status: response.status,
          code: safe.code,
          requestId: safe.requestId ?? validHeaderId,
          retryAfterSeconds,
          retryAt: safe.retryAt,
          actions: safe.actions,
          fields: safe.fields,
          triesLeft: safe.triesLeft,
        });
      }
      return data as TResponse;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted)
        throw new ApiError(
          timedOut ? 'timeout' : 'cancelled',
          timedOut ? 'The API request timed out.' : 'The API request was cancelled.',
        );
      if (error instanceof TypeError || !reachedServer)
        throw new ApiError('network', 'The network is unavailable.');
      throw new ApiError('unexpected', 'The API request failed.');
    } finally {
      clearTimeout(timer);
      input.signal?.removeEventListener('abort', onAbort);
    }
  }
  return async function request<TResponse, TBody = never>(
    input: HttpRequest<TBody>,
  ): Promise<TResponse> {
    try {
      return await send<TResponse, TBody>(input);
    } catch (error) {
      if (!authorizer || input.credential === undefined || !isUnauthorized(error)) throw error;
      // A 401 on an authenticated request: renew once (shared), then repeat the same request,
      // with the same Idempotency-Key and body, exactly once.
      const renewed = await authorizer.renew(input.credential);
      if (renewed === undefined) throw error;
      try {
        return await send<TResponse, TBody>({ ...input, credential: renewed });
      } catch (retryError) {
        if (isUnauthorized(retryError)) await authorizer.rejected();
        throw retryError;
      }
    }
  };
}
