import type {
  AdapterListResult,
  AdapterResult,
  DeliveryAdapter,
  DeliveryRequest,
  PendingReminder,
  ReminderData,
  ReminderTarget,
} from '@/lib/reminders';
import { REMINDER_DATA_VERSION, REMINDER_ID_PREFIX } from '@/lib/reminders';

/**
 * Local delivery through the phone's own notification queue. This is the only reminder code that
 * touches expo-notifications. It imports specific build files, never the package root: the root
 * turns on automatic push-token registration. Modules are loaded lazily so an old development
 * client fails safely inside a result instead of at start-up.
 */
type Trigger = { type: 'date'; date: Date } | { type: 'daily'; hour: number; minute: number };

/**
 * 'default' is the phone's own notification sound, used when POS is closed or in the background.
 * While POS is open the foreground handler decides: silent, unless a kind has its own rule.
 */
type NativeContent = {
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default' | false;
};

export type LocalNative = {
  schedule: (request: {
    identifier: string;
    content: NativeContent;
    trigger: Trigger;
  }) => Promise<string>;
  cancel: (identifier: string) => Promise<void>;
  getAll: () => Promise<{ identifier: string; content: { data?: unknown } }[]>;
};

/** Trigger shapes: 'at' is an exact moment; 'daily' follows the phone's local clock. */
export function toNativeTrigger(trigger: DeliveryRequest['trigger']): Trigger {
  return trigger.kind === 'at'
    ? { type: 'date', date: new Date(trigger.instant) }
    : { type: 'daily', hour: trigger.hour, minute: trigger.minute };
}

function isTarget(value: unknown): value is ReminderTarget {
  const t = value as { screen?: unknown; itemId?: unknown } | null;
  if (!t || typeof t !== 'object') return false;
  if (['program', 'today', 'focus', 'training', 'plan_today'].includes(String(t.screen)))
    return true;
  return t.screen === 'plan_item' && typeof t.itemId === 'string';
}

/** Reads only our own data shape back from a waiting notification. Anything else is ignored. */
export function readPending(id: string, data: unknown): PendingReminder | null {
  if (!id.startsWith(REMINDER_ID_PREFIX)) return null;
  const d = data as Partial<ReminderData> | null;
  if (!d || typeof d !== 'object' || d.v !== REMINDER_DATA_VERSION) return null;
  if (typeof d.typeId !== 'string' || typeof d.entityId !== 'string' || !isTarget(d.target))
    return null;
  if (d.instant === null)
    return { id, kind: 'daily', instant: null, typeId: d.typeId, entityId: d.entityId };
  if (typeof d.instant !== 'string' || !Number.isFinite(Date.parse(d.instant))) return null;
  return { id, kind: 'at', instant: d.instant, typeId: d.typeId, entityId: d.entityId };
}

export function createLocalReminderAdapter(load: () => Promise<LocalNative>): DeliveryAdapter {
  return {
    async schedule(id, request): Promise<AdapterResult> {
      try {
        const native = await load();
        await native.schedule({
          identifier: id,
          // The title and body go only into the visible notification. Data has no text.
          content: {
            title: request.title,
            body: request.body,
            data: { ...request.data },
            sound: request.silent ? false : 'default',
          },
          trigger: toNativeTrigger(request.trigger),
        });
        return { ok: true };
      } catch {
        return { ok: false };
      }
    },
    async cancel(id): Promise<AdapterResult> {
      try {
        if (!id.startsWith(REMINDER_ID_PREFIX)) return { ok: false };
        await (await load()).cancel(id);
        return { ok: true };
      } catch {
        return { ok: false };
      }
    },
    async listPending(): Promise<AdapterListResult> {
      try {
        const all = await (await load()).getAll();
        const items: PendingReminder[] = [];
        for (const n of all) {
          const item = readPending(n.identifier, n.content?.data);
          if (item) items.push(item);
        }
        return { ok: true, items };
      } catch {
        return { ok: false };
      }
    },
  };
}

export const localReminderAdapter = createLocalReminderAdapter(async () => {
  const [schedule, cancel, getAll, types] = await Promise.all([
    import('expo-notifications/build/scheduleNotificationAsync'),
    import('expo-notifications/build/cancelScheduledNotificationAsync'),
    import('expo-notifications/build/getAllScheduledNotificationsAsync'),
    import('expo-notifications/build/Notifications.types'),
  ]);
  const kinds = types.SchedulableTriggerInputTypes;
  return {
    schedule: (request) =>
      schedule.scheduleNotificationAsync({
        identifier: request.identifier,
        content: request.content,
        trigger:
          request.trigger.type === 'date'
            ? { type: kinds.DATE, date: request.trigger.date }
            : { type: kinds.DAILY, hour: request.trigger.hour, minute: request.trigger.minute },
      }),
    cancel: cancel.cancelScheduledNotificationAsync,
    getAll: getAll.getAllScheduledNotificationsAsync,
  };
});
