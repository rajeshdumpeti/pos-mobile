import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, GlassCard, SwitchRow } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { isRemindersBuildEnabled } from '@/config/env';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { PAUSED_WORDS, useRemindersPaused } from '@/features/reminders/settings';
import { NativePicker } from '@/features/today/NativePicker';
import { usePlanning } from '@/features/today/PlanningProvider';
import { pickerDate, wallClock, wallTimeCandidates } from '@/features/today/presentation';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { routes } from '@/navigation';
import { clockLabel, useReminderChoice } from '../data/reminderChoice';
import { Row, SectionTitle } from './parts';

/**
 * One reminder on training days. POS asks for notifications only here, when someone turns it on.
 * It works at once and is not part of the plan that is being changed.
 */
export function ReminderCard() {
  const router = useRouter();
  const { daylight } = useTheme();
  const { account } = usePlanning();
  const { ready, on, time, names, change } = useReminderChoice(account);
  const paused = useRemindersPaused(account);
  const [picking, setPicking] = useState(false);
  const [blocked, setBlocked] = useState(false);
  if (!isRemindersBuildEnabled() || !ready) return null;
  const zone = resolveTimeZone() ?? 'UTC';
  const today = localDate(new Date(), zone);
  const instant = wallTimeCandidates(today, time, zone)[0];
  const turn = async (next: boolean) => {
    change({ on: next });
    setBlocked(false);
    if (!next) return;
    const permission = await notificationPermissionAdapter.check().catch(() => undefined);
    if (permission?.authorization === 'notDetermined')
      router.navigate(routes.app.notificationPermission);
    else if (permission?.authorization === 'denied') setBlocked(true);
  };
  const line = <View style={{ height: 1, backgroundColor: daylight.layered.divider }} />;
  return (
    <>
      <SectionTitle title="Reminder" line="Works right away, without saving" />
      <GlassCard radius={24} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        <SwitchRow
          label="Remind me on training days"
          caption={paused ? PAUSED_WORDS : 'One message, never more'}
          info="You get one message on each training day. If you already trained, moved or skipped it, no message comes. If you miss a day, I ask you once in the app and don’t send more."
          value={on}
          onChange={(next) => void turn(next)}
        />
        {on ? (
          <>
            {line}
            <View style={{ marginHorizontal: -16 }}>
              <Row title="Time" value={clockLabel(time)} last onPress={() => setPicking(true)} />
            </View>
            {line}
            <SwitchRow
              label="Show the workout’s name"
              caption="Off: others only see “POS reminder”"
              value={names}
              onChange={(next) => change({ names: next })}
            />
          </>
        ) : null}
      </GlassCard>
      {on && blocked ? (
        <Banner
          variant="notice"
          message="Notifications are off for POS. Turn them on in Settings to get this reminder."
          actionLabel="Open Settings"
          onAction={() => void Linking.openSettings().catch(() => undefined)}
        />
      ) : null}
      {picking ? (
        <NativePicker
          mode="time"
          zone={zone}
          label="Reminder time"
          value={instant ? new Date(instant) : pickerDate(today, zone)}
          onConfirm={(chosen) => change({ time: wallClock(chosen, zone) })}
          onConfirmWall={(wall) => change({ time: wall.clock })}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}
