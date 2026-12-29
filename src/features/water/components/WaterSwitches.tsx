import { useState } from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, GlassCard, SwitchRow } from '@/design-system/daylight';
import { isRemindersBuildEnabled, isWaterBuildEnabled } from '@/config/env';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { usePlanning } from '@/features/today/PlanningProvider';
import { PAUSED_WORDS, useRemindersPaused } from '@/features/reminders/settings';
import { routes } from '@/navigation';
import { useWater } from '../data/useWater';
import { useWaterPreferences } from '../data/preferences';

/** Runs before the permission page opens, for example to let a sheet leave first. */
export type BeforeAsking = () => void | Promise<void>;
/** iOS opens a page behind a sheet, so the sheet has to be gone first. */
export const SHEET_LEAVES_MS = 450;
export const sheetGone = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, SHEET_LEAVES_MS);
  });

/** Turning reminders on, together with what the phone allows. */
export function useWaterReminderChoice(beforeAsking?: BeforeAsking) {
  const router = useRouter();
  const { account } = usePlanning();
  const { reminders, change } = useWaterPreferences(account);
  const [blocked, setBlocked] = useState(false);
  return {
    reminders,
    /** The phone does not allow POS to notify. */
    blocked: blocked && reminders === 'on',
    choose: async (on: boolean) => {
      change({ reminders: on ? 'on' : 'off' });
      setBlocked(false);
      if (!on) return;
      const permission = await notificationPermissionAdapter.check().catch(() => undefined);
      if (permission?.authorization === 'notDetermined') {
        await beforeAsking?.();
        router.navigate(routes.app.notificationPermission);
      } else if (permission?.authorization === 'denied') setBlocked(true);
    },
  };
}

export function RemindersBlocked() {
  return (
    <Banner
      variant="notice"
      message="Notifications are off for POS. Turn them on in Settings to get water reminders."
      actionLabel="Open Settings"
      onAction={() => void Linking.openSettings().catch(() => undefined)}
    />
  );
}

export function WaterReminderSwitch({ beforeAsking }: { beforeAsking?: BeforeAsking }) {
  const paused = useRemindersPaused(usePlanning().account);
  const { reminders, blocked, choose } = useWaterReminderChoice(beforeAsking);
  if (!isRemindersBuildEnabled()) return null;
  return (
    <>
      <SwitchRow
        label="Water reminders"
        caption={paused ? PAUSED_WORDS : 'Only when you’re behind'}
        info="At 11 AM, 2 PM and 5 PM the app looks at your glasses. You get a notification only if you have had less water than planned by then."
        value={reminders === 'on'}
        onChange={(on) => void choose(on)}
      />
      {blocked ? <RemindersBlocked /> : null}
    </>
  );
}

/** Water in Profile: the way back after hiding the card, and the reminders switch. */
export function WaterProfileSection() {
  return isWaterBuildEnabled() ? <Section /> : null;
}

function Section() {
  const { water } = useWater();
  const { account } = usePlanning();
  const { hidden, change } = useWaterPreferences(account);
  if (!water) return null;
  return (
    <GlassCard style={{ paddingHorizontal: 16, paddingVertical: 6 }}>
      <SwitchRow
        label="Water on Today"
        caption="Eight glasses a day, below your tasks"
        value={!hidden}
        onChange={(on) => change({ hidden: !on })}
      />
      {hidden ? null : <WaterReminderSwitch />}
    </GlassCard>
  );
}
