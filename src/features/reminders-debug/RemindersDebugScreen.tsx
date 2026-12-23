import { Redirect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session/SessionProvider';
import { useNotificationPermission } from '@/features/notification-permission/presentation';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { usePermission } from '@/features/notification-permission/usePermission';
import { Button, DayScreen, DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes } from '@/navigation/routes';
import type { ReminderResult } from '@/lib/reminders';
import {
  clearForegroundHandler,
  installForegroundBannerHandler,
  localReminderAdapter,
} from '@/services/reminders';

import { morningReminderRequest } from '@/features/today/reminders';
import { createDebugEngine, debugRequest } from './debugType';

const MINUTE = 60_000;
const ONE = 'one-minute';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <DayText variant="caption" color="textSecondary">
      {label}: {value}
    </DayText>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        gap: 6,
        padding: 16,
        borderRadius: daylight.radii.card,
        borderWidth: 1,
        borderColor: daylight.colors.border,
        backgroundColor: daylight.colors.surface,
      }}
    >
      {children}
    </View>
  );
}

const describe = (r: ReminderResult) =>
  `${r.status}${r.reason ? ` (${r.reason})` : ''}${
    r.counts ? ` +${r.counts.scheduled} -${r.counts.cancelled} skipped ${r.counts.skipped}` : ''
  }`;

function RemindersDebugPanel() {
  const session = useSession();
  const accountId = session.status === 'signedIn' ? session.account.accountId : null;
  const accountRef = useRef<string | null>(accountId);
  accountRef.current = accountId;

  const { state } = usePermission(notificationPermissionAdapter);
  const openPermission = useNotificationPermission();
  const permissionButton = useRef<View>(null);

  const engine = useMemo(
    () =>
      createDebugEngine({
        getAccountId: () => accountRef.current,
        checkAuthorization: async () => (await notificationPermissionAdapter.check()).authorization,
      }),
    [],
  );

  const [waiting, setWaiting] = useState<string>('-');
  const [last, setLast] = useState<string>('-');

  const refresh = useCallback(async () => {
    const r = await localReminderAdapter.listPending();
    setWaiting(r.ok ? String(r.items.length) : 'unknown');
  }, []);

  useEffect(() => {
    // Foreground banner only while this screen is open; cleared on leaving.
    void installForegroundBannerHandler('debug');
    void refresh();
    return () => {
      void clearForegroundHandler('debug');
    };
  }, [refresh]);

  const run = useCallback(
    async (action: () => Promise<ReminderResult>) => {
      const result = await action();
      setLast(describe(result));
      await refresh();
    },
    [refresh],
  );

  const at = (minutes: number) => ({
    kind: 'at' as const,
    instant: new Date(Date.now() + minutes * MINUTE).toISOString(),
  });

  return (
    <DayScreen testID="reminders-debug-screen">
      <DayText variant="title">Reminders debug (dev only)</DayText>

      <Panel>
        <Row
          label="Permission"
          value={state.permission ? state.permission.authorization : state.phase}
        />
        <Row label="Waiting" value={waiting} />
        <Row label="Last result" value={last} />
      </Panel>

      <View style={{ gap: 10 }}>
        <Button
          label="Open permission screen"
          variant="secondary"
          pressableRef={permissionButton}
          onPress={() => openPermission(permissionButton)}
        />
        <Button
          label="Remind me in 1 minute"
          onPress={() => run(() => engine.upsert(debugRequest(ONE, at(1))))}
        />
        <Button
          label="Replace it: move to 2 minutes"
          variant="secondary"
          onPress={() => run(() => engine.upsert(debugRequest(ONE, at(2))))}
        />
        <Button
          label="Daily reminder 2 minutes from now"
          variant="secondary"
          onPress={() => {
            const d = new Date(Date.now() + 2 * MINUTE);
            return run(() =>
              engine.upsert(
                debugRequest('daily-test', {
                  kind: 'daily',
                  hour: d.getHours(),
                  minute: d.getMinutes(),
                }),
              ),
            );
          }}
        />
        <Button
          label="Morning reminder in 2 minutes"
          variant="secondary"
          onPress={() => {
            // The real type and target. The next sync puts it back to 8:00.
            const d = new Date(Date.now() + 2 * MINUTE);
            return run(() =>
              engine.upsert(morningReminderRequest({ hour: d.getHours(), minute: d.getMinutes() })),
            );
          }}
        />
        <Button
          label="Schedule 60 reminders (from tomorrow)"
          variant="secondary"
          onPress={() =>
            run(async () => {
              let scheduled = 0;
              let skipped = 0;
              const base = Date.now() + 24 * 60 * MINUTE;
              for (let i = 0; i < 60; i += 1) {
                const r = await engine.upsert(
                  debugRequest(`bulk-${i}`, {
                    kind: 'at',
                    instant: new Date(base + i * MINUTE).toISOString(),
                  }),
                );
                if (r.status === 'scheduled') scheduled += 1;
                else skipped += 1;
              }
              return {
                ok: true,
                status: 'scheduled',
                counts: { scheduled, cancelled: 0, skipped },
              };
            })
          }
        />
        <Button
          label="Cancel the 1-minute reminder"
          variant="text"
          onPress={() => run(() => engine.cancel('ntf_debug_test', ONE))}
        />
        <Button label="Cancel all" variant="text" onPress={() => run(() => engine.cancelAll())} />
      </View>
    </DayScreen>
  );
}

/** Hidden developer screen. Renders only in __DEV__; otherwise sends the user to Today. */
export function RemindersDebugScreen() {
  if (!__DEV__) return <Redirect href={routes.app.index} />;
  return <RemindersDebugPanel />;
}
