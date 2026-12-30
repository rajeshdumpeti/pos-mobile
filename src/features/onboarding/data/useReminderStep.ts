import { useState } from 'react';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { useKindsFor } from '@/features/profile/data/useKinds';
import { useNotificationAccess } from '@/features/profile/data/useNotificationAccess';
import type { KindId } from '@/features/profile/logic/kinds';
import { ALLOWED_AUTHORIZATION } from '@/features/reminders/appEngine';
import { defaultReminderSettings, reminderSettings } from '@/features/reminders/settings';
import { timeOf } from '@/features/workout/logic/clock';

/**
 * The reminder page. Nothing is on until the person switches it on. The phone's own question comes
 * only after Continue, and only when something was chosen.
 */
export function useReminderStep(account: string) {
  const access = useNotificationAccess();
  const { ready, list, turn } = useKindsFor(account);
  const [on, setOn] = useState<KindId[]>([]);
  const [shown, setShown] = useState<KindId>('morning');
  const [denied, setDenied] = useState(false);
  /** False when the phone will not show them. */
  const keep = async (): Promise<boolean> => {
    // Never asked and nothing chosen: the first task with a time may still ask once, as always.
    // Only what would start by itself after that is switched off.
    const asked = access !== 'ask';
    for (const { id } of list) if (on.length || asked || id !== 'tasks') turn(id, on.includes(id));
    if (!on.length || access === 'allowed') return true;
    if (access === 'blocked') return false;
    try {
      const { authorization } = await notificationPermissionAdapter.request();
      const allowed = ALLOWED_AUTHORIZATION.has(authorization);
      setDenied(!allowed);
      return allowed;
    } catch {
      setDenied(true);
      return false;
    }
  };
  return {
    ready: ready && access !== undefined,
    blocked: access === 'blocked',
    /** Chosen here, but the phone will not show them. */
    silent: denied || access === 'blocked',
    kinds: list,
    on,
    shown,
    turn: (id: KindId, next: boolean) => {
      if (next) setShown(id);
      setOn((all) => (next ? [...all, id] : all.filter((one) => one !== id)));
    },
    all: (next: boolean) => setOn(next ? list.map(({ id }) => id) : []),
    keep,
  };
}

/** Good morning comes when the day starts, and water waits while the person sleeps. */
export async function keepHours(
  account: string,
  wake: number,
  sleep: number,
  /** The wake-up time before this change. A morning time chosen in Notifications stays. */
  before?: number | null,
) {
  const { morningTime } = await reminderSettings.load(account);
  const follows =
    before == null
      ? morningTime === defaultReminderSettings.morningTime
      : morningTime === timeOf(before);
  await reminderSettings.change(account, {
    ...(follows ? { morningTime: timeOf(wake) } : {}),
    sleep: { from: timeOf(sleep), to: timeOf(wake) },
  });
}
