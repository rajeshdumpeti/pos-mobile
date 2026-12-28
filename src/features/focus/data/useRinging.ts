import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { isRemindersBuildEnabled } from '@/config/env';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { routes } from '@/navigation';

/**
 * The phone can only ring at the end when notifications are allowed. POS never asks by itself:
 * this says whether there is something to offer, and what a tap does.
 */
export function useRinging() {
  const router = useRouter();
  const [state, setState] = useState<'fine' | 'ask' | 'blocked'>('fine');
  const check = useCallback(async () => {
    if (!isRemindersBuildEnabled()) return;
    const permission = await notificationPermissionAdapter.check().catch(() => undefined);
    setState(
      permission?.authorization === 'notDetermined'
        ? 'ask'
        : permission?.authorization === 'denied'
          ? 'blocked'
          : 'fine',
    );
  }, []);
  useEffect(() => {
    void check();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check();
    });
    return () => subscription.remove();
  }, [check]);
  if (state === 'fine') return undefined;
  return state === 'ask'
    ? {
        label: 'Ring when it ends',
        onPress: () => router.navigate(routes.app.notificationPermission),
      }
    : {
        label: 'Notifications are off. Open Settings',
        onPress: () => void Linking.openSettings().catch(() => undefined),
      };
}
