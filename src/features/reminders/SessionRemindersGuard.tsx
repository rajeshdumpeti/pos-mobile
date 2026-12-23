import { useEffect, useMemo, useRef } from 'react';
import { useRootNavigationState, useRouter, type Href } from 'expo-router';

import { isRemindersBuildEnabled } from '@/config/env';
import { useSession } from '@/features/auth/session';
import { localDate, resolveTimeZone } from '@/features/today/time';
import {
  clearForegroundHandler,
  installForegroundBannerHandler,
  tapSource,
} from '@/services/reminders';

import { getAppReminderEngine, setReminderAccount } from './appEngine';
import { createSessionReminders } from './sessionReminders';
import { alertStore } from './storage';
import { createTapHandler } from './tapHandling';

/**
 * Mounted once at the root, above the signed-in app, so it still sees the session end.
 * Renders nothing. It owns sign-out cleanup, account changes, the flag-off cleanup, the foreground
 * banner handler and reminder taps.
 */
export function SessionRemindersGuard() {
  const session = useSession();
  const router = useRouter();
  const navigationKey = useRootNavigationState()?.key;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const readyRef = useRef(false);
  readyRef.current = Boolean(navigationKey);
  const routerRef = useRef(router);
  routerRef.current = router;

  const controller = useMemo(
    () =>
      createSessionReminders({
        engine: getAppReminderEngine(),
        alerts: alertStore,
        setAccount: setReminderAccount,
        flagOn: isRemindersBuildEnabled,
        handler: {
          acquire: () => void installForegroundBannerHandler('app'),
          release: () => void clearForegroundHandler('app'),
        },
      }),
    [],
  );
  const taps = useMemo(
    () =>
      createTapHandler({
        source: tapSource,
        getSession: () => sessionRef.current,
        navigationReady: () => readyRef.current,
        navigate: (route) => routerRef.current.navigate(route as Href),
        today: () => localDate(new Date(), resolveTimeZone() ?? 'UTC'),
      }),
    [],
  );

  useEffect(() => {
    controller.onSession(session);
  }, [controller, session]);

  useEffect(() => {
    if (!isRemindersBuildEnabled()) return;
    void taps.start();
    return () => taps.stop();
  }, [taps]);

  useEffect(() => {
    if (isRemindersBuildEnabled()) taps.process();
  }, [taps, session, navigationKey]);

  return null;
}
