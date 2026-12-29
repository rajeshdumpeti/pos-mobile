import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname, useRouter } from 'expo-router';

import { isProfileBuildEnabled, isRemindersBuildEnabled } from '@/config/env';
import { useOpenSheetCount } from '@/design-system/daylight';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { resolveTimeZone } from '@/features/today/time';
import { usePlanning } from '@/features/today/PlanningProvider';
import { routes } from '@/navigation';
import { localReminderAdapter } from '@/services/reminders';

import { getAppReminderEngine, isNotificationAllowed } from './appEngine';
import { createPermissionPrompt } from './permissionPrompt';
import { createSaveHandler } from './saveHandler';
import { morningTime, reminderSettings, useReminderRevision } from './settings';
import { alertStore, createAlertBook, promptStore } from './storage';
import { createReminderSync } from './sync';

const TAB_PATHS = new Set(['/', '/plan']);

/**
 * Mounted inside PlanningSessionScope, beside the screens. Renders nothing. With the flag off it
 * does nothing at all. With it on, it runs the signed-in account's reminder work: the save hook,
 * sync and the one-time permission prompt.
 */
export function RemindersProvider() {
  return isRemindersBuildEnabled() ? <RemindersRuntime /> : null;
}

function RemindersRuntime() {
  const planning = usePlanning();
  const router = useRouter();
  const pathname = usePathname();
  const sheets = useOpenSheetCount();
  const generation = useRef(0);
  const screen = useRef({ pathname, sheets });
  screen.current = { pathname, sheets };
  const planningRef = useRef(planning);
  planningRef.current = planning;

  const parts = useMemo(() => {
    const account = planning.account;
    const engine = getAppReminderEngine();
    const book = createAlertBook(alertStore, account);
    const current = () => planningRef.current.current();
    const sync = createReminderSync({
      accountId: account,
      engine,
      now: () => Date.now(),
      zone: resolveTimeZone,
      current,
      saveGeneration: () => generation.current,
      records: book,
      morningAt: () => morningTime(account),
      readPage: async (date, zone, cursor) => {
        const p = planningRef.current;
        const page = await p.service.selectedDate(p.credential(), date, zone, cursor);
        return {
          items: page.items,
          nextCursor: page.page.has_more ? page.page.next_cursor : null,
        };
      },
      listWaitingIds: async () => {
        const r = await localReminderAdapter.listPending();
        return r.ok ? new Set(r.items.map((i) => i.id)) : null;
      },
    });
    const prompt = createPermissionPrompt({
      accountId: account,
      store: promptStore,
      authorization: async () => (await notificationPermissionAdapter.check()).authorization,
      open: () => router.navigate(routes.app.notificationPermission),
      clear: () => TAB_PATHS.has(screen.current.pathname) && screen.current.sheets === 0,
    });
    const onSaved = createSaveHandler({
      engine,
      now: () => Date.now(),
      zone: resolveTimeZone,
      current,
      noteSave: () => {
        generation.current += 1;
      },
      records: book,
      onFutureStartSaved: () => {
        const ask = () => {
          prompt.request();
          void prompt.tryOpen(); // opens now only if Today or Plan is clear; else on the next change
        };
        if (!isProfileBuildEnabled()) return ask();
        // Someone who turned task reminders off is not asked to allow them.
        void reminderSettings.load(account).then((chosen) => {
          if (chosen.on && chosen.tasks) ask();
        });
      },
    });
    return { sync, prompt, onSaved };
    // One set per account; the router and refs are stable enough for the closures above.
  }, [planning.account]);

  // Sign-in or cold start: sync now. Then, whenever permission turns on, sync now.
  const allowed = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    const checkPermission = async () => {
      const now = await isNotificationAllowed().catch(() => false);
      const before = allowed.current;
      allowed.current = now;
      if (now && before === false) void parts.sync.run({ force: true });
    };
    void checkPermission().then(() => void parts.sync.run({ force: true }));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void checkPermission();
      void parts.sync.run(); // at most once every 15 minutes
    });
    return () => subscription.remove();
  }, [parts]);

  // Something changed in Profile, Notifications: plan the waiting ones again.
  const revision = useReminderRevision();
  const planned = useRef(revision);
  useEffect(() => {
    if (planned.current === revision) return;
    planned.current = revision;
    void parts.sync.run({ force: true });
  }, [parts, revision]);

  useEffect(() => planning.onSaved((event) => void parts.onSaved(event)), [planning, parts]);

  // Leaving the permission screen with permission now allowed syncs at once, so the item the
  // user just saved gets its reminder. The prompt waits for Today or Plan with no sheet open.
  const previous = useRef(pathname);
  useEffect(() => {
    const left = previous.current === routes.app.notificationPermission;
    previous.current = pathname;
    if (left) {
      void isNotificationAllowed()
        .catch(() => false)
        .then((now) => {
          const before = allowed.current;
          allowed.current = now;
          if (now && before !== true) void parts.sync.run({ force: true });
        });
    }
    void parts.prompt.tryOpen();
  }, [pathname, sheets, parts]);

  return null;
}
