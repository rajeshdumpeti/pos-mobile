import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { isNotificationAllowed } from '@/features/reminders/appEngine';
import { reminderSettings } from '@/features/reminders/settings';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';

/** `ask`: the phone never asked. `blocked`: only the phone's own settings can change it. */
export type NotificationAccess = 'ask' | 'allowed' | 'blocked';

async function read(): Promise<NotificationAccess> {
  if (await isNotificationAllowed()) return 'allowed';
  const { authorization } = await notificationPermissionAdapter.check();
  return authorization === 'notDetermined' ? 'ask' : 'blocked';
}

/** What the phone allows, read again after coming back from its settings. */
export function useNotificationAccess(): NotificationAccess | undefined {
  const [access, setAccess] = useState<NotificationAccess>();
  const before = useRef(access);
  const check = useCallback(() => {
    let active = true;
    read()
      .catch((): NotificationAccess => 'blocked')
      .then((now) => {
        if (!active) return;
        // Allowed just now: whatever was chosen can be planned at once.
        if (now === 'allowed' && before.current && before.current !== 'allowed')
          reminderSettings.planAgain();
        before.current = now;
        setAccess(now);
      });
    return () => {
      active = false;
    };
  }, []);
  useFocusEffect(check);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);
  return access;
}
