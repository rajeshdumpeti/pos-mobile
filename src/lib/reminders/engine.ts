import {
  MAX_PENDING_AT_REMINDERS,
  REMINDER_DATA_VERSION,
  REMINDER_ID_PREFIX,
  type DeliveryAdapter,
  type DeliveryRequest,
  type PendingReminder,
  type ReminderRange,
  type ReminderReason,
  type ReminderRequest,
  type ReminderResult,
  type ReminderSettingsReader,
  type ReminderType,
} from './types';

export type ReminderEngineDeps = {
  /** Registered types. Anything else is rejected. */
  types: readonly ReminderType[];
  /** Current account, or null when nobody is signed in. */
  getAccountId: () => string | null;
  /** Epoch milliseconds. */
  now: () => number;
  adapters: { local: DeliveryAdapter; push?: DeliveryAdapter };
  /** true = notifications allowed. A rejected promise means "could not find out". */
  checkPermission: () => Promise<boolean>;
  settings: ReminderSettingsReader;
};

export type ReminderEngine = {
  upsert(request: ReminderRequest): Promise<ReminderResult>;
  cancel(typeId: string, entityId: string): Promise<ReminderResult>;
  reconcile(
    typeId: string,
    range: ReminderRange,
    requests: ReminderRequest[],
  ): Promise<ReminderResult>;
  cancelAll(): Promise<ReminderResult>;
};

/** Defaults only. Saving settings arrives in N3. */
export function createDefaultSettingsReader(): ReminderSettingsReader {
  return { isTypeEnabled: (type) => type.defaultEnabled, hideTitles: () => false };
}

export function reminderId(accountId: string, typeId: string, entityId: string): string {
  return `${REMINDER_ID_PREFIX}${accountId}:${typeId}:${entityId}`;
}

const SAFE_PART = /^[A-Za-z0-9._-]{1,128}$/;
const HIDDEN_TITLE = 'POS';

const done = (
  status: ReminderResult['status'],
  reason?: ReminderReason,
  counts?: ReminderResult['counts'],
): ReminderResult => ({
  ok: status === 'scheduled' || status === 'cancelled',
  status,
  ...(reason ? { reason } : {}),
  ...(counts ? { counts } : {}),
});

type Permission = 'allowed' | 'off' | 'unknown';
type Gate =
  { open: true; hide: boolean } | { open: false; reason: ReminderReason; cancelWaiting: boolean };

function parseInstant(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function validTarget(target: ReminderRequest['target'] | undefined): boolean {
  if (!target) return false;
  if (['plan_today', 'program', 'today', 'focus', 'training', 'food'].includes(target.screen))
    return true;
  return target.screen === 'plan_item' && SAFE_PART.test(String(target.itemId));
}

function validRequest(r: ReminderRequest): boolean {
  if (!r || !SAFE_PART.test(String(r.typeId)) || !SAFE_PART.test(String(r.entityId))) return false;
  if (typeof r.title !== 'string' || typeof r.body !== 'string') return false;
  if (typeof r.privateBody !== 'string' || !validTarget(r.target)) return false;
  const t = r.trigger;
  if (t?.kind === 'at') return parseInstant(t.instant) !== null;
  if (t?.kind === 'daily') {
    return (
      Number.isInteger(t.hour) &&
      t.hour >= 0 &&
      t.hour <= 23 &&
      Number.isInteger(t.minute) &&
      t.minute >= 0 &&
      t.minute <= 59
    );
  }
  return false;
}

function sooner(a: { instant: number; id: string }, b: { instant: number; id: string }) {
  return a.instant - b.instant || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function createReminderEngine(deps: ReminderEngineDeps): ReminderEngine {
  const types = new Map(deps.types.map((t) => [t.id, t]));
  let tail: Promise<unknown> = Promise.resolve();

  /** One operation at a time, in call order. A failure never blocks the next one. */
  function enqueue(run: () => Promise<ReminderResult>): Promise<ReminderResult> {
    const result = tail.then(run).catch((): ReminderResult => done('failed', 'internal_error'));
    tail = result;
    return result;
  }

  const safe = async <T>(fn: () => T | Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  };

  async function permission(): Promise<Permission> {
    try {
      return (await deps.checkPermission()) ? 'allowed' : 'off';
    } catch {
      return 'unknown';
    }
  }

  async function gate(type: ReminderType): Promise<Gate> {
    // Only a successful check that says "off" may cancel waiting reminders.
    const enabled = await safe(() => deps.settings.isTypeEnabled(type), false);
    if (!enabled) return { open: false, reason: 'type_off', cancelWaiting: true };
    const perm = await permission();
    if (perm === 'off') return { open: false, reason: 'permission_off', cancelWaiting: true };
    if (perm === 'unknown')
      return { open: false, reason: 'permission_unknown', cancelWaiting: false };
    const hide = await safe(() => deps.settings.hideTitles(), true);
    return { open: true, hide };
  }

  const adapterFor = (type: ReminderType) =>
    type.route === 'push' ? deps.adapters.push : deps.adapters.local;

  async function safeCancel(adapter: DeliveryAdapter, id: string): Promise<boolean> {
    return safe(async () => (await adapter.cancel(id)).ok, false);
  }
  async function safeList(adapter: DeliveryAdapter): Promise<PendingReminder[] | null> {
    return safe(async () => {
      const r = await adapter.listPending();
      return r.ok ? r.items.filter((i) => i.id.startsWith(REMINDER_ID_PREFIX)) : null;
    }, null);
  }

  function toDelivery(r: ReminderRequest, hide: boolean): DeliveryRequest {
    const instant =
      r.trigger.kind === 'at' ? new Date(Date.parse(r.trigger.instant)).toISOString() : null;
    return {
      title: hide ? HIDDEN_TITLE : r.title,
      body: hide ? r.privateBody : r.body,
      trigger: r.trigger.kind === 'at' ? { kind: 'at', instant: instant as string } : r.trigger,
      data: {
        v: REMINDER_DATA_VERSION,
        typeId: r.typeId,
        entityId: r.entityId,
        instant,
        target: r.target,
      },
      ...(r.silent ? { silent: true } : {}),
    };
  }

  /** Resolve the shared preconditions of upsert/reconcile. */
  function resolveType(typeId: string): { type: ReminderType } | { fail: ReminderResult } {
    const type = types.get(typeId);
    if (!type) return { fail: done('rejected', 'unknown_type') };
    if (type.route === 'push' && !deps.adapters.push)
      return { fail: done('skipped', 'not_available') };
    return { type };
  }

  async function doUpsert(r: ReminderRequest): Promise<ReminderResult> {
    if (!validRequest(r)) return done('rejected', 'invalid_input');
    const resolved = resolveType(r.typeId);
    if ('fail' in resolved) return resolved.fail;
    const { type } = resolved;
    // POS-timed types need quiet hours and the daily cap, which are not connected yet.
    if (type.timing === 'pos') return done('skipped', 'pos_timing_not_ready');
    const accountId = deps.getAccountId();
    if (!accountId || !SAFE_PART.test(accountId)) return done('rejected', 'no_account');
    const adapter = adapterFor(type) as DeliveryAdapter;
    const id = reminderId(accountId, r.typeId, r.entityId);

    const g = await gate(type);
    if (!g.open) {
      if (g.cancelWaiting && !(await safeCancel(adapter, id)))
        return done('failed', 'adapter_failed');
      return done('skipped', g.reason);
    }
    if (r.trigger.kind === 'at' && Date.parse(r.trigger.instant) <= deps.now()) {
      if (!(await safeCancel(adapter, id))) return done('failed', 'adapter_failed');
      return done('skipped', 'in_past');
    }

    const delivery = toDelivery(r, g.hide);
    if (r.trigger.kind === 'daily') {
      const ok = await safe(async () => (await adapter.schedule(id, delivery)).ok, false);
      return ok ? done('scheduled') : done('failed', 'adapter_failed');
    }

    // 'at': keep the soonest MAX reminders across the whole phone.
    const pending = await safeList(adapter);
    if (!pending) return done('failed', 'adapter_failed');
    const mine = { id, instant: Date.parse(r.trigger.instant) };
    const others = pending
      .filter((p) => p.kind === 'at' && p.instant !== null && p.id !== id)
      .map((p) => ({ id: p.id, instant: Date.parse(p.instant as string) }))
      .filter((p) => Number.isFinite(p.instant));
    const keep = [...others, mine].sort(sooner).slice(0, MAX_PENDING_AT_REMINDERS);
    const keepIds = new Set(keep.map((k) => k.id));
    for (const o of others) if (!keepIds.has(o.id)) await safeCancel(adapter, o.id);
    if (!keepIds.has(id)) {
      if (!(await safeCancel(adapter, id))) return done('failed', 'adapter_failed');
      return done('skipped', 'over_limit');
    }
    const ok = await safe(async () => (await adapter.schedule(id, delivery)).ok, false);
    return ok ? done('scheduled') : done('failed', 'adapter_failed');
  }

  async function doCancel(typeId: string, entityId: string): Promise<ReminderResult> {
    if (!SAFE_PART.test(String(typeId)) || !SAFE_PART.test(String(entityId))) {
      return done('rejected', 'invalid_input');
    }
    const resolved = resolveType(typeId);
    if ('fail' in resolved) return resolved.fail;
    const accountId = deps.getAccountId();
    if (!accountId || !SAFE_PART.test(accountId)) return done('rejected', 'no_account');
    const ok = await safeCancel(
      adapterFor(resolved.type) as DeliveryAdapter,
      reminderId(accountId, typeId, entityId),
    );
    return ok ? done('cancelled') : done('failed', 'adapter_failed');
  }

  async function doReconcile(
    typeId: string,
    range: ReminderRange,
    requests: ReminderRequest[],
  ): Promise<ReminderResult> {
    const from = parseInstant(range?.from);
    const to = parseInstant(range?.to);
    if (from === null || to === null || from >= to || !Array.isArray(requests)) {
      return done('rejected', 'invalid_input');
    }
    const resolved = resolveType(typeId);
    if ('fail' in resolved) return resolved.fail;
    const { type } = resolved;
    // POS-timed types need quiet hours and the daily cap, which are not connected yet.
    if (type.timing === 'pos') return done('skipped', 'pos_timing_not_ready');
    const accountId = deps.getAccountId();
    if (!accountId || !SAFE_PART.test(accountId)) return done('rejected', 'no_account');
    if (requests.some((r) => !validRequest(r) || r.typeId !== typeId)) {
      return done('rejected', 'invalid_input');
    }
    const adapter = adapterFor(type) as DeliveryAdapter;
    const prefix = reminderId(accountId, typeId, '');
    const counts = { scheduled: 0, cancelled: 0, skipped: 0 };

    const pending = await safeList(adapter);
    if (!pending) return done('failed', 'adapter_failed');
    const inScope = (p: PendingReminder) =>
      p.id.startsWith(prefix) &&
      p.kind === 'at' &&
      p.instant !== null &&
      Date.parse(p.instant) >= from &&
      Date.parse(p.instant) < to;
    const scope = pending.filter(inScope);

    const g = await gate(type);
    if (!g.open && !g.cancelWaiting) return done('skipped', g.reason); // could not find out: touch nothing

    const now = deps.now();
    const atWanted = new Map<string, ReminderRequest>();
    const dailyWanted: ReminderRequest[] = [];
    if (g.open) {
      for (const r of requests) {
        if (r.trigger.kind === 'daily') {
          dailyWanted.push(r);
          continue;
        }
        const ms = Date.parse(r.trigger.instant);
        if (ms <= now || ms < from || ms >= to) counts.skipped += 1;
        else atWanted.set(reminderId(accountId, typeId, r.entityId), r);
      }
    }

    // Soonest MAX across the phone: untouched reminders plus the ones we want.
    const untouched = pending
      .filter((p) => p.kind === 'at' && p.instant !== null && !scope.includes(p))
      .map((p) => ({ id: p.id, instant: Date.parse(p.instant as string) }))
      .filter((p) => Number.isFinite(p.instant));
    const wanted = [...atWanted.entries()].map(([id, r]) => ({
      id,
      instant: Date.parse((r.trigger as { instant: string }).instant),
    }));
    const keep = new Set(
      [...untouched, ...wanted]
        .sort(sooner)
        .slice(0, MAX_PENDING_AT_REMINDERS)
        .map((k) => k.id),
    );

    let failed = false;
    for (const u of untouched) {
      if (keep.has(u.id)) continue;
      if (await safeCancel(adapter, u.id)) counts.cancelled += 1;
      else failed = true;
    }
    for (const p of scope) {
      if (atWanted.has(p.id) && keep.has(p.id)) continue; // replaced below
      if (await safeCancel(adapter, p.id)) counts.cancelled += 1;
      else failed = true;
    }
    if (g.open) {
      for (const [id, r] of atWanted) {
        if (!keep.has(id)) {
          counts.skipped += 1;
          continue;
        }
        const ok = await safe(
          async () => (await adapter.schedule(id, toDelivery(r, g.hide))).ok,
          false,
        );
        if (ok) counts.scheduled += 1;
        else failed = true;
      }
      for (const r of dailyWanted) {
        const id = reminderId(accountId, typeId, r.entityId);
        const ok = await safe(
          async () => (await adapter.schedule(id, toDelivery(r, g.hide))).ok,
          false,
        );
        if (ok) counts.scheduled += 1;
        else failed = true;
      }
    }
    if (failed) return done('failed', 'adapter_failed', counts);
    const reason = g.open ? undefined : g.reason;
    return done(counts.scheduled > 0 || g.open ? 'scheduled' : 'cancelled', reason, counts);
  }

  async function doCancelAll(): Promise<ReminderResult> {
    const counts = { scheduled: 0, cancelled: 0, skipped: 0 };
    let failed = false;
    for (const adapter of [deps.adapters.local, deps.adapters.push]) {
      if (!adapter) continue;
      const pending = await safeList(adapter);
      if (!pending) {
        failed = true;
        continue;
      }
      for (const p of pending) {
        if (await safeCancel(adapter, p.id)) counts.cancelled += 1;
        else failed = true;
      }
    }
    return failed ? done('failed', 'adapter_failed', counts) : done('cancelled', undefined, counts);
  }

  return {
    upsert: (request) => enqueue(() => doUpsert(request)),
    cancel: (typeId, entityId) => enqueue(() => doCancel(typeId, entityId)),
    reconcile: (typeId, range, requests) => enqueue(() => doReconcile(typeId, range, requests)),
    cancelAll: () => enqueue(doCancelAll),
  };
}
