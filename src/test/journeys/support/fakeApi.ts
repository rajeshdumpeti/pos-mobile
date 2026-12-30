// Test-only. An in-memory stand-in for the POS backend, answering at the `fetch` level so the
// real API client, services, schemas and providers run unchanged. Synthetic data only.
// The journeys depend on what the app does, never on how it looks, so this file must not change
// when screens are restyled.

export const ACCOUNT_ID = '10000000-0000-4000-8000-000000000001';
export const SESSION_ID = '10000000-0000-4000-8000-0000000000a1';
export const ZONE = 'America/New_York';
export const TEST_EMAIL = 'journey@example.test';
export const TEST_PASSWORD = 'correct horse battery staple';

type Json = Record<string, unknown>;
export type FakeItem = {
  id: string;
  title: string;
  scheduled_for_date: string;
  timezone: string;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  is_priority: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
};
export type FakeNotification = {
  notification_id: string;
  source: 'today' | 'plan';
  category: 'reminder' | 'attention';
  event_type: 'plan.item_starting_soon' | 'today.items_remaining';
  title: string;
  message: string;
  created_at: string;
  group: 'today' | 'earlier';
  is_read: boolean;
  read_at: string | null;
  source_timezone: string;
  navigation: Json;
};

export function localDateIn(zone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

let counter = 0;
export function uuid(): string {
  counter += 1;
  return `30000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
}

function onboardingConfiguration() {
  return {
    priority_life_areas: ['health', 'nutrition', 'fitness', 'focus', 'money', 'habits', 'sleep'],
    unit_systems: ['metric', 'imperial'],
    currencies: ['USD', 'INR', 'CAD', 'GBP', 'EUR', 'AUD'],
    optional_goal_fields: [],
    integration_identifiers: ['apple_health', 'calendar'],
    integration_preference_values: ['interested', 'not_interested', 'deferred'],
    notification_identifiers: ['workout', 'water'],
    notification_preference_values: ['enabled', 'disabled', 'deferred'],
    routine_creation_supported: false,
  };
}

export type FakeApiOptions = {
  /** Start with onboarding still to do (default false: onboarding finished). */
  onboardingRequired?: boolean;
  /** Whether the server flag for Voice is on (default true). */
  voiceEnabled?: boolean;
  items?: Partial<FakeItem>[];
  notifications?: Partial<FakeNotification>[];
};

export function createFakeApi(options: FakeApiOptions = {}) {
  const today = () => localDateIn(ZONE);
  const state = {
    offline: false,
    onboardingRequired: options.onboardingRequired ?? false,
    voiceEnabled: options.voiceEnabled ?? true,
    items: new Map<string, FakeItem>(),
    notifications: [] as FakeNotification[],
    createdByKey: new Map<string, FakeItem>(),
    onboarding: {
      status: 'not_started' as 'not_started' | 'in_progress' | 'completed',
      version: 0,
      areas: [] as string[],
      unit: null as string | null,
      unitConfirmed: false,
      currency: null as string | null,
      currencyConfirmed: false,
      integrations: {} as Record<string, string>,
      notifications: {} as Record<string, string>,
      about: {} as Record<string, unknown>,
      steps: [] as string[],
    },
  };
  /** Every request the app made, as "METHOD /path" plus its parsed body and headers. */
  const calls: {
    method: string;
    path: string;
    query: URLSearchParams;
    body: Json | undefined;
    headers: Record<string, string>;
  }[] = [];

  const stamp = () => new Date().toISOString();
  const addItem = (partial: Partial<FakeItem> = {}): FakeItem => {
    const now = stamp();
    const item: FakeItem = {
      id: uuid(),
      title: 'Untitled',
      scheduled_for_date: today(),
      timezone: ZONE,
      scheduled_start_at: null,
      scheduled_end_at: null,
      is_priority: false,
      completed_at: null,
      created_at: now,
      updated_at: now,
      version: 1,
      ...partial,
    };
    state.items.set(item.id, item);
    return item;
  };
  const addNotification = (partial: Partial<FakeNotification> = {}): FakeNotification => {
    const n: FakeNotification = {
      notification_id: uuid(),
      source: 'plan',
      category: 'reminder',
      event_type: 'plan.item_starting_soon',
      title: 'Plan starts soon',
      message: 'Your scheduled item starts soon.',
      created_at: stamp(),
      group: 'today',
      is_read: false,
      read_at: null,
      source_timezone: ZONE,
      navigation: { state: 'unavailable', action: null, selected_date: null, plan_item_id: null },
      ...partial,
    };
    state.notifications.push(n);
    return n;
  };
  (options.items ?? []).forEach((i) => addItem(i));
  (options.notifications ?? []).forEach((n) => addNotification(n));

  // ---------------------------------------------------------------- builders
  const summary = (item: FakeItem) => ({
    plan_item_id: item.id,
    title: item.title,
    scheduled_start_at: item.scheduled_start_at,
    scheduled_end_at: item.scheduled_end_at,
    scheduled_for_date: item.scheduled_for_date,
    timezone: item.timezone,
    domain: 'plan_item',
    state: item.completed_at ? 'completed' : 'incomplete',
    action: 'plan_item.view',
    completed_at: item.completed_at,
  });
  const byTime = (a: FakeItem, b: FakeItem) =>
    (a.scheduled_start_at ?? 'z').localeCompare(b.scheduled_start_at ?? 'z') ||
    a.created_at.localeCompare(b.created_at);

  function todayResource() {
    const date = today();
    const all = [...state.items.values()].filter((i) => i.scheduled_for_date === date).sort(byTime);
    const open = all.filter((i) => !i.completed_at);
    const done = all.filter((i) => i.completed_at);
    const first = open[0];
    const labels = ['NEXT', 'LATER', 'LATER', 'LATER'] as const;
    const generated = stamp();
    const section = (items: FakeItem[], max: number) => ({
      state: items.length ? 'available' : 'empty',
      items: items.slice(0, max).map(summary),
      action: 'plan_item.create',
    });
    return {
      contract_version: '1.0',
      generated_at: generated,
      timezone: ZONE,
      local_date: date,
      freshness: { state: 'current', as_of: generated },
      daily_status: {
        state: 'available',
        code: all.length === 0 ? 'getting_started' : open.length === 0 ? 'complete' : 'on_track',
        eligible: all.length,
        completed: done.length,
        remaining: open.length,
        overdue: 0,
      },
      next_best_action: first
        ? {
            state: 'populated',
            code: first.scheduled_start_at ? 'upcoming' : 'unscheduled',
            domain: 'plan_item',
            recommendation: 'Next',
            reason: 'Next item',
            action: 'plan_item.view',
            plan_item_id: first.id,
            evidence: {
              eligible: all.length,
              remaining: open.length,
              is_priority: first.is_priority,
              scheduled_start_at: first.scheduled_start_at,
            },
          }
        : {
            state: all.length ? 'insufficient_data' : 'new_user',
            code: all.length ? 'all_plan_items_complete' : 'create_first_plan_item',
            domain: 'plan_item',
            recommendation: 'Create a plan item',
            reason: 'No incomplete eligible plan items',
            action: 'plan_item.create',
            plan_item_id: null,
            evidence: {
              eligible: all.length,
              remaining: 0,
              is_priority: null,
              scheduled_start_at: null,
            },
          },
      score: {
        state: all.length ? 'available' : 'no_score',
        percentage: all.length ? Math.floor((done.length * 100) / all.length + 0.5) : null,
        numerator: done.length,
        denominator: all.length,
        breakdown: all.map((i) => ({
          item_id: i.id,
          domain: 'plan_item',
          eligibility_reason: 'assigned_current_local_date',
          weight: 1,
          earned_weight: i.completed_at ? 1 : 0,
          completion_state: i.completed_at ? 'completed' : 'incomplete',
        })),
      },
      progress: { state: 'unavailable', reason: 'no_supported_measurement_sources', metrics: [] },
      up_next: {
        state: open.length ? 'available' : 'empty',
        items: open
          .slice(0, 4)
          .map((item, index) => ({ item: summary(item), label: labels[index] })),
        action: 'plan_item.create',
      },
      top_priorities: section(
        open.filter((i) => i.is_priority),
        3,
      ),
      wins: section(done, 3),
      capabilities: {
        state: 'partial',
        actions: ['plan_item.create', 'plan_item.view', 'plan_item.update', 'plan_item.complete'],
        priority_life_areas: ['focus'],
        configured_goals: [],
        measurement_sources: [],
      },
    };
  }

  function planResource(selected: string) {
    const current = today();
    const relation = selected < current ? 'past' : selected > current ? 'future' : 'current';
    const all = [...state.items.values()]
      .filter((i) => i.scheduled_for_date === selected)
      .sort(byTime);
    const open = all.filter((i) => !i.completed_at);
    const done = all.length - open.length;
    const scheduled = open.filter((i) => i.scheduled_start_at).length;
    const generated = stamp();
    const dayItem = (item: FakeItem) => ({
      ...item,
      section: item.completed_at
        ? 'completed'
        : item.scheduled_start_at
          ? 'scheduled_incomplete'
          : 'unscheduled_incomplete',
      timing_state: item.completed_at
        ? 'completed'
        : item.scheduled_start_at
          ? 'upcoming'
          : 'unscheduled',
      action: 'plan_item.view',
    });
    return {
      contract_version: '1.0',
      generated_at: generated,
      timezone: ZONE,
      selected_date: selected,
      date_relation: relation,
      freshness: { state: 'current', as_of: generated },
      summary: {
        total: all.length,
        completed: done,
        remaining: open.length,
        scheduled_remaining: scheduled,
        unscheduled_remaining: open.length - scheduled,
        completion_percentage: all.length ? Math.floor((done * 100) / all.length + 0.5) : null,
      },
      insight: {
        state: all.length ? 'available' : 'empty',
        code: all.length ? 'current_unscheduled' : 'selected_date_empty',
        recommendation: all.length ? 'Review this day' : 'Create a plan item',
        reason: all.length
          ? 'Items are assigned to this date.'
          : 'No items are assigned to this date.',
        action: 'plan_item.create',
        plan_item_id: null,
        evidence: {
          selected_date: selected,
          date_relation: relation,
          total: all.length,
          completed: done,
          remaining: open.length,
          is_priority: null,
          timing_state: null,
          scheduled_start_at: null,
        },
      },
      items: all.map(dayItem),
      page: { limit: 50, next_cursor: null, has_more: false },
    };
  }

  const unread = () => state.notifications.filter((n) => !n.is_read).length;
  function onboardingResource() {
    const o = state.onboarding;
    const areasOk = o.areas.length > 0;
    const ready = o.unitConfirmed;
    const completed = o.status === 'completed';
    return {
      status: o.status,
      contract_version: '1.0',
      version: o.version,
      priority_life_areas: o.areas,
      unit_preference: { value: o.unit, confirmed: o.unitConfirmed },
      currency_preference: { value: o.currency, confirmed: o.currencyConfirmed },
      goals: {},
      integration_preferences: o.integrations,
      notification_preferences: o.notifications,
      about_you: o.about,
      finished_steps: o.steps,
      requirements: {
        priority_life_areas_satisfied: areasOk,
        unit_system_satisfied: o.unitConfirmed,
        currency_satisfied: o.currencyConfirmed,
        ready_to_complete: ready,
      },
      recommended_next_action: completed
        ? 'onboarding_completed'
        : ready
          ? 'complete_onboarding'
          : 'confirm_unit_system',
      completed_at: completed ? stamp() : null,
      configuration: onboardingConfiguration(),
    };
  }

  const tokens = () => ({
    access_token: 'journey-access-token',
    refresh_token: 'journey-refresh-token-0123456789',
    token_type: 'Bearer',
    access_expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    refresh_expires_at: new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString(),
    account_id: ACCOUNT_ID,
    session_id: SESSION_ID,
    onboarding_required: state.onboardingRequired,
    display_name: 'Journey Tester',
  });

  // ------------------------------------------------------------------ router
  type Reply = { status: number; body?: unknown };
  const ok = (body: unknown, status = 200): Reply => ({ status, body });
  const error = (status: number, code: string, message: string): Reply => ({
    status,
    body: { code, message, request_id: 'req-journey-0001', details: [] },
  });

  function route(
    method: string,
    path: string,
    query: URLSearchParams,
    body: Json | undefined,
    headers: Record<string, string>,
  ): Reply {
    // ---- auth
    if (path === '/api/v1/auth/registration-policy')
      return ok({
        legal_consent_required: false,
        legal_policy_status: 'deferred_nonproduction',
        terms_version: null,
        terms_url: null,
        privacy_version: null,
        privacy_url: null,
      });
    if (method === 'POST' && path === '/api/v1/auth/sessions') {
      if (body?.email === TEST_EMAIL && body?.password === TEST_PASSWORD) return ok(tokens());
      return error(401, 'invalid_credentials', 'Check your email and password.');
    }
    if (method === 'POST' && path === '/api/v1/auth/sessions/refresh') return ok(tokens());
    if (method === 'GET' && path === '/api/v1/auth/session')
      return ok({
        account_id: ACCOUNT_ID,
        session_id: SESSION_ID,
        display_name: 'Journey Tester',
        onboarding_required: state.onboardingRequired,
      });
    if (method === 'DELETE' && path === '/api/v1/auth/session') return { status: 204 };
    if (method === 'DELETE' && path === '/api/v1/auth/sessions') return { status: 204 };

    // ---- features and account
    if (method === 'GET' && path === '/api/v1/features')
      return ok({ contract_version: '1.0', voice_entry: { enabled: state.voiceEnabled } });
    if (method === 'PUT' && path === '/api/v1/account/timezone')
      return ok({
        contract_version: '1.0',
        timezone: body?.timezone,
        updated_at: stamp(),
        version: 1,
      });

    // ---- planning
    if (method === 'GET' && path === '/api/v1/today') return ok(todayResource());
    if (method === 'GET' && path === '/api/v1/plan')
      return ok(planResource(String(query.get('selected_date'))));
    if (method === 'POST' && path === '/api/v1/plan/items') {
      const key = headers['idempotency-key'] ?? '';
      const existing = state.createdByKey.get(key);
      if (existing) return ok(existing, 201);
      const created = addItem({
        title: String(body?.title ?? ''),
        scheduled_for_date: String(body?.scheduled_for_date),
        timezone: String(body?.timezone ?? ZONE),
        scheduled_start_at: (body?.scheduled_start_at as string | null) ?? null,
        scheduled_end_at: (body?.scheduled_end_at as string | null) ?? null,
        is_priority: Boolean(body?.is_priority),
      });
      state.createdByKey.set(key, created);
      return ok(created, 201);
    }
    const itemMatch = path.match(/^\/api\/v1\/plan\/items\/([0-9a-f-]{36})(\/complete)?$/i);
    if (itemMatch) {
      const item = state.items.get(itemMatch[1]!);
      if (!item) return error(404, 'plan_item_not_found', 'Not found.');
      if (method === 'GET') return ok(item);
      if (body?.expected_version !== item.version)
        return error(409, 'version_conflict', 'This item changed.');
      if (itemMatch[2] && method === 'POST') {
        item.completed_at = stamp();
        item.is_priority = false;
      } else if (method === 'PATCH') {
        for (const key of [
          'title',
          'scheduled_for_date',
          'timezone',
          'scheduled_start_at',
          'scheduled_end_at',
          'is_priority',
        ] as const)
          if (key in (body ?? {})) (item as Record<string, unknown>)[key] = body![key];
      }
      item.version += 1;
      item.updated_at = stamp();
      return ok(item);
    }

    // ---- notifications
    if (method === 'GET' && path === '/api/v1/notifications') {
      const source = (query.get('source') ?? 'all') as 'all' | 'today' | 'plan';
      return ok({
        contract_version: '1.0',
        generated_at: stamp(),
        timezone: query.get('timezone'),
        filter: source,
        unread_count: unread(),
        items: state.notifications.filter((n) => source === 'all' || n.source === source),
        next_cursor: null,
        has_more: false,
      });
    }
    if (method === 'GET' && path === '/api/v1/notifications/unread-count')
      return ok({
        contract_version: '1.0',
        source: 'all',
        unread_count: unread(),
        generated_at: stamp(),
      });
    if (method === 'POST' && path === '/api/v1/notifications/read-all') {
      const source = String(body?.source ?? 'all');
      let marked = 0;
      for (const n of state.notifications)
        if (!n.is_read && (source === 'all' || n.source === source)) {
          n.is_read = true;
          n.read_at = stamp();
          marked += 1;
        }
      return ok({
        contract_version: '1.0',
        source,
        marked_read_count: marked,
        unread_count: unread(),
        read_at: stamp(),
      });
    }
    const readMatch = path.match(/^\/api\/v1\/notifications\/([0-9a-f-]{36})\/read$/i);
    if (method === 'POST' && readMatch) {
      const n = state.notifications.find((x) => x.notification_id === readMatch[1]);
      if (!n) return error(404, 'notification_not_found', 'Not found.');
      n.is_read = true;
      n.read_at = n.read_at ?? stamp();
      return ok({
        contract_version: '1.0',
        notification_id: n.notification_id,
        is_read: true,
        read_at: n.read_at,
        source: 'all',
        unread_count: unread(),
      });
    }

    // ---- onboarding
    if (method === 'GET' && path === '/api/v1/onboarding') return ok(onboardingResource());
    if (method === 'PATCH' && path === '/api/v1/onboarding') {
      const o = state.onboarding;
      if (body?.expected_version !== o.version) return error(409, 'version_conflict', 'Changed.');
      if (Array.isArray(body?.priority_life_areas)) o.areas = body!.priority_life_areas as string[];
      if (body?.about_you)
        o.about = Object.fromEntries(
          Object.entries({ ...o.about, ...(body.about_you as Json) }).filter(
            ([, value]) => value !== null,
          ),
        );
      if (Array.isArray(body?.finished_steps))
        o.steps = [...new Set([...o.steps, ...(body!.finished_steps as string[])])];
      if (body?.unit_system) o.unit = body.unit_system as string;
      if (body?.unit_system_confirmed) o.unitConfirmed = true;
      if (body?.currency) o.currency = body.currency as string;
      if (body?.currency_confirmed) o.currencyConfirmed = true;
      if (body?.integration_preferences)
        o.integrations = body.integration_preferences as Record<string, string>;
      if (body?.notification_preferences)
        o.notifications = body.notification_preferences as Record<string, string>;
      o.status = 'in_progress';
      o.version += 1;
      return ok(onboardingResource());
    }
    if (method === 'POST' && path === '/api/v1/onboarding/complete') {
      const o = state.onboarding;
      if (body?.expected_version !== o.version) return error(409, 'version_conflict', 'Changed.');
      if (!o.unitConfirmed) return error(409, 'onboarding_incomplete', 'Not ready.');
      o.status = 'completed';
      o.version += 1;
      state.onboardingRequired = false;
      return ok(onboardingResource());
    }
    return error(404, 'not_found', `No fake route for ${method} ${path}`);
  }

  // --------------------------------------------------------------- fetch shim
  const fetchImpl = async (
    input: unknown,
    init?: { method?: string; headers?: Record<string, string>; body?: string },
  ) => {
    if (state.offline) throw new TypeError('Network request failed');
    const url = new URL(String(input));
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = Object.fromEntries(
      Object.entries(init?.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
    );
    const body = init?.body ? (JSON.parse(init.body) as Json) : undefined;
    calls.push({ method, path: url.pathname, query: url.searchParams, body, headers });
    const reply = route(method, url.pathname, url.searchParams, body, headers);
    const responseHeaders = new Map<string, string>([['x-request-id', 'req-journey-0001']]);
    if (reply.body !== undefined) responseHeaders.set('content-type', 'application/json');
    return {
      status: reply.status,
      ok: reply.status < 400,
      headers: { get: (name: string) => responseHeaders.get(name.toLowerCase()) ?? null },
      json: async () => reply.body,
    } as unknown as Response;
  };

  return {
    state,
    calls,
    fetch: fetchImpl as unknown as typeof fetch,
    addItem,
    addNotification,
    /** Calls the app made, filtered by method and path. */
    callsTo: (method: string, path: string) =>
      calls.filter((c) => c.method === method && c.path === path),
    today,
  };
}
export type FakeApi = ReturnType<typeof createFakeApi>;
