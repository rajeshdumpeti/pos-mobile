import type { ReminderEngine } from '@/lib/reminders';
import {
  ITEM_REMINDER_TYPE,
  alertRecordFor,
  hasFutureStart,
  itemReminderRequest,
  type AlertRecord,
} from '@/features/plan/reminders';
import type { SavedItemEvent } from '@/features/today/savedItems';

export type SaveHandlerDeps = {
  engine: ReminderEngine;
  now: () => number;
  zone: () => string | undefined;
  current: () => boolean;
  /** Called first for every confirmed save, so a running sync knows its read may be old. */
  noteSave: () => void;
  records: {
    ready: () => Promise<void>;
    get: (itemId: string) => AlertRecord | undefined;
    set: (record: AlertRecord) => Promise<void>;
  };
  /** A create or update left an incomplete item with a future start time. */
  onFutureStartSaved: () => void;
};

/**
 * After a CONFIRMED create, update, complete or delete: schedule or replace the item's reminder, or
 * cancel it. Fire and forget: it never throws, and nothing in a save waits for it.
 */
export function createSaveHandler(deps: SaveHandlerDeps): (event: SavedItemEvent) => Promise<void> {
  return async (event) => {
    try {
      deps.noteSave();
      if (!deps.current()) return;
      const { item } = event;
      const zone = deps.zone();
      await deps.records.ready();
      const now = deps.now();
      const request =
        zone && event.kind !== 'remove'
          ? itemReminderRequest(item, { now, zone, record: deps.records.get(item.id) })
          : null;
      if (!deps.current()) return;
      if (request) {
        const result = await deps.engine.upsert(request);
        const record = alertRecordFor(item, request);
        if (result.status === 'scheduled' && record && deps.current())
          await deps.records.set(record);
      } else {
        await deps.engine.cancel(ITEM_REMINDER_TYPE.id, item.id);
      }
      if (
        !['complete', 'remove'].includes(event.kind) &&
        deps.current() &&
        hasFutureStart(item, now)
      ) {
        deps.onFutureStartSaved();
      }
    } catch {
      /* A reminder problem never reaches the save. */
    }
  };
}
