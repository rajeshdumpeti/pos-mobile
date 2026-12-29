import { useCallback, useEffect, useState } from 'react';
import { isRemindersBuildEnabled } from '@/config/env';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { useRemindersPaused } from '@/features/reminders/settings';

/** Whether a reminder will really come for a time that is chosen now. Never promised otherwise. */
export type ReminderPromise = 'yes' | 'ask' | 'blocked' | 'paused' | 'none';
export const promiseWords: Record<ReminderPromise, string | undefined> = {
  yes: 'You get a reminder',
  ask: 'POS asks if it may remind you',
  blocked: 'No reminder. Notifications are off for POS',
  paused: 'No reminder. Notifications are off in Profile',
  none: undefined,
};

export function useReminderPromise(account: string, asking: boolean): ReminderPromise {
  const paused = useRemindersPaused(account);
  const [permission, setPermission] = useState<string>();
  const check = useCallback(async () => {
    const answer = await notificationPermissionAdapter.check().catch(() => undefined);
    setPermission(answer?.authorization);
  }, []);
  useEffect(() => {
    if (asking && isRemindersBuildEnabled()) void check();
  }, [asking, check]);
  if (!isRemindersBuildEnabled() || permission === undefined) return 'none';
  if (paused) return 'paused';
  if (permission === 'notDetermined') return 'ask';
  return permission === 'denied' ? 'blocked' : 'yes';
}
