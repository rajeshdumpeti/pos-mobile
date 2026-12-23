import type { ReminderRequest, ReminderType } from '@/lib/reminders';
import { shiftDate } from './calendar';
import { localDate } from '@/features/today/time';

/** NTF-N2. Pure: plan item data in, a reminder request (or nothing) out. */
export const ITEM_REMINDER_TYPE: ReminderType = {
  id: 'plan.item_starting_soon',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Items starting soon',
};

export const ITEM_LEAD_MS = 15 * 60_000;
/** Today and the next 6 days. */
export const ITEM_WINDOW_DAYS = 6;

/** The facts a reminder needs. Both the item response and a Plan list row satisfy this. */
export type ReminderItem = {
  id: string;
  title: string;
  scheduled_start_at: string | null;
  completed_at: string | null;
};

/** Small on-device record: no titles. One entry says "this start time already has its alert". */
export type AlertRecord = { itemId: string; start: string; alertAt: string };

export type ItemReminderContext = {
  /** Epoch milliseconds. */
  now: number;
  /** The phone's IANA zone: decides which local dates are "today" and "the next 6 days". */
  zone: string;
  /** What we remembered for this item, if anything. */
  record?: AlertRecord;
};

/** An incomplete item with a start time still to come. The only items that may ever alert. */
export function hasFutureStart(item: ReminderItem, now: number): boolean {
  if (item.completed_at || !item.scheduled_start_at) return false;
  const start = Date.parse(item.scheduled_start_at);
  return Number.isFinite(start) && start > now;
}

function inWindow(start: number, now: number, zone: string): boolean {
  const today = localDate(new Date(now), zone);
  const last = shiftDate(today, ITEM_WINDOW_DAYS);
  const day = localDate(new Date(start), zone);
  return Boolean(last) && day >= today && day <= (last as string);
}

/**
 * 15 minutes before the start. With less than 15 minutes to go, at the start time ("starts now").
 * An item alerts at most once per start time: when the record says this start already had its
 * alert time pass, there is no second one. A new start time is a new alert.
 */
export function itemReminderRequest(
  item: ReminderItem,
  ctx: ItemReminderContext,
): ReminderRequest | null {
  if (!hasFutureStart(item, ctx.now)) return null;
  const start = Date.parse(item.scheduled_start_at as string);
  if (!inWindow(start, ctx.now, ctx.zone)) return null;
  const rec = ctx.record;
  if (
    rec &&
    rec.itemId === item.id &&
    Date.parse(rec.start) === start &&
    Date.parse(rec.alertAt) <= ctx.now
  ) {
    return null;
  }
  const early = start - ITEM_LEAD_MS > ctx.now;
  const fireAt = early ? start - ITEM_LEAD_MS : start;
  const quoted = `"${item.title}"`;
  return {
    typeId: ITEM_REMINDER_TYPE.id,
    entityId: item.id,
    trigger: { kind: 'at', instant: new Date(fireAt).toISOString() },
    title: 'Starting soon',
    body: early ? `${quoted} starts in 15 minutes.` : `${quoted} starts now.`,
    privateBody: early
      ? 'An item in your plan starts in 15 minutes.'
      : 'An item in your plan starts now.',
    target: { screen: 'plan_item', itemId: item.id },
  };
}

/** The record to keep once a request has actually been scheduled. */
export function alertRecordFor(item: ReminderItem, request: ReminderRequest): AlertRecord | null {
  if (request.trigger.kind !== 'at' || !item.scheduled_start_at) return null;
  return {
    itemId: item.id,
    start: new Date(Date.parse(item.scheduled_start_at)).toISOString(),
    alertAt: request.trigger.instant,
  };
}
