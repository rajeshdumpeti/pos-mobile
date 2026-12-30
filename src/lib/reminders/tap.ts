import { REMINDER_DATA_VERSION, REMINDER_ID_PREFIX, type ReminderTarget } from './types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates what a tapped reminder carries. Returns the target to open, or null when the tap must
 * be ignored: not ours, another account, unknown version, unknown target or malformed data.
 * Pure. The account comes from the notification identifier (pos.v1:<account>:...), because the
 * stored data deliberately holds no account.
 */
export function parseReminderTap(
  tap: { identifier: unknown; data: unknown },
  accountId: string,
): ReminderTarget | null {
  const id = tap.identifier;
  if (typeof id !== 'string' || !accountId || id.includes('\n')) return null;
  if (!id.startsWith(`${REMINDER_ID_PREFIX}${accountId}:`)) return null;
  const data = tap.data as { v?: unknown; target?: { screen?: unknown; itemId?: unknown } } | null;
  if (!data || typeof data !== 'object' || data.v !== REMINDER_DATA_VERSION) return null;
  const target = data.target;
  if (!target || typeof target !== 'object') return null;
  if (target.screen === 'plan_today') return { screen: 'plan_today' };
  if (target.screen === 'program') return { screen: 'program' };
  if (target.screen === 'focus') return { screen: 'focus' };
  if (target.screen === 'training') return { screen: 'training' };
  if (target.screen === 'food') return { screen: 'food' };
  if (target.screen === 'today') return { screen: 'today' };
  if (
    target.screen === 'plan_item' &&
    typeof target.itemId === 'string' &&
    UUID.test(target.itemId)
  ) {
    return { screen: 'plan_item', itemId: target.itemId };
  }
  return null;
}
