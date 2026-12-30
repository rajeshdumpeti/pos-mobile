import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { isRemindersBuildEnabled, isWaterBuildEnabled } from '@/config/env';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { isAsleep } from '@/features/onboarding/logic/about';
import {
  useReminderRevision,
  useReminderSettings,
  type ReminderSettings,
} from '@/features/reminders/settings';
import { usePlanning } from '@/features/today/PlanningProvider';
import { resolveTimeZone } from '@/features/today/time';
import { minutesOf } from '@/features/workout/logic/clock';
import { useWater, useWaterFreshness } from './data/useWater';
import { useWaterPreferences } from './data/preferences';
import { WATER_REMINDER_TYPE, waterReminderRange, waterReminders } from './logic/reminders';
import type { Water } from './types';

/** `null` removes every waiting water reminder. */
async function setReminders(water: Water | null, sleep?: ReminderSettings['sleep']) {
  const now = Date.now();
  const zone = resolveTimeZone();
  if (!zone) return;
  await getAppReminderEngine().reconcile(
    WATER_REMINDER_TYPE.id,
    waterReminderRange(now),
    water
      ? waterReminders(
          { local_date: water.local_date, count: water.filled_glasses.length },
          zone,
          now,
          sleep && ((minute) => isAsleep(minute, minutesOf(sleep.to), minutesOf(sleep.from))),
        )
      : [],
  );
}

/**
 * Mounted once beside the signed-in screens. Renders nothing. It keeps Water fresh and makes the
 * phone's waiting reminders match it. With the switch off it only removes what an earlier build
 * may have left.
 */
export function WaterRuntime() {
  return isWaterBuildEnabled() ? <WaterOn /> : <WaterOff />;
}

function WaterOff() {
  useEffect(() => {
    if (isRemindersBuildEnabled()) void setReminders(null);
  }, []);
  return null;
}

function WaterOn() {
  useWaterFreshness();
  const { account } = usePlanning();
  const { water, off } = useWater();
  const { ready, hidden, reminders } = useWaterPreferences(account);
  const pathname = usePathname();
  const revision = useReminderRevision();
  const { sleep } = useReminderSettings(account);
  // Only a confirmed answer may change reminders. A failed read leaves them alone.
  const wanted = !ready ? undefined : off || hidden || reminders !== 'on' ? null : water;
  const latest = useRef(wanted);
  latest.current = wanted;
  const sleeping = useRef(sleep);
  sleeping.current = sleep;
  useEffect(() => {
    if (!isRemindersBuildEnabled() || wanted === undefined) return;
    void setReminders(wanted, sleeping.current);
    // The path covers coming back from the notification permission screen.
  }, [pathname, revision, wanted]);
  useEffect(() => {
    if (!isRemindersBuildEnabled()) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && latest.current !== undefined)
        void setReminders(latest.current, sleeping.current);
    });
    return () => subscription.remove();
  }, []);
  return null;
}
