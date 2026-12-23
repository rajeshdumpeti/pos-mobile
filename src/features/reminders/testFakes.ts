import {
  createDefaultSettingsReader,
  createReminderEngine,
  type AdapterListResult,
  type AdapterResult,
  type DeliveryAdapter,
  type DeliveryRequest,
  type PendingReminder,
  type ReminderEngine,
} from '@/lib/reminders';
import { ITEM_REMINDER_TYPE } from '@/features/plan/reminders';
import { MORNING_REMINDER_TYPE } from '@/features/today/reminders';

/** An in-memory stand-in for the phone's notification queue. Test support only. */
export class FakeAdapter implements DeliveryAdapter {
  store = new Map<string, DeliveryRequest>();
  calls: string[] = [];
  async schedule(id: string, request: DeliveryRequest): Promise<AdapterResult> {
    this.calls.push(`schedule:${id}`);
    this.store.set(id, request);
    return { ok: true };
  }
  async cancel(id: string): Promise<AdapterResult> {
    this.calls.push(`cancel:${id}`);
    this.store.delete(id);
    return { ok: true };
  }
  async listPending(): Promise<AdapterListResult> {
    const items: PendingReminder[] = [...this.store].map(([id, r]) => ({
      id,
      kind: r.data.instant === null ? 'daily' : 'at',
      instant: r.data.instant,
      typeId: r.data.typeId,
      entityId: r.data.entityId,
    }));
    return { ok: true, items };
  }
}

export function realEngine(options: {
  adapter: FakeAdapter;
  now: () => number;
  account: () => string | null;
  permission?: () => Promise<boolean>;
}): ReminderEngine {
  return createReminderEngine({
    types: [ITEM_REMINDER_TYPE, MORNING_REMINDER_TYPE],
    getAccountId: options.account,
    now: options.now,
    adapters: { local: options.adapter },
    checkPermission: options.permission ?? (async () => true),
    settings: createDefaultSettingsReader(),
  });
}

/** A jest-mock engine for tests that only look at what was asked of it. */
export function mockEngine() {
  const engine = {
    upsert: jest.fn().mockResolvedValue({ ok: true, status: 'scheduled' }),
    cancel: jest.fn().mockResolvedValue({ ok: true, status: 'cancelled' }),
    reconcile: jest.fn().mockResolvedValue({
      ok: true,
      status: 'scheduled',
      counts: { scheduled: 0, cancelled: 0, skipped: 0 },
    }),
    cancelAll: jest.fn().mockResolvedValue({ ok: true, status: 'cancelled' }),
  };
  return engine satisfies ReminderEngine;
}
