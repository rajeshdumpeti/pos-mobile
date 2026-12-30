import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { isFoodBuildEnabled, isRemindersBuildEnabled } from '@/config/env';
import { isAsleep } from '@/features/onboarding/logic/about';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { useReminderRevision, useReminderSettings } from '@/features/reminders/settings';
import { usePlanning } from '@/features/today/PlanningProvider';
import { minutesOf } from '@/features/workout/logic/clock';
import { useOptionalFood } from './FoodContext';
import { useFoodReminderChoice } from './data/reminderChoice';
import { FOOD_REMINDER_TYPE, foodReminderRange, foodReminders } from './logic/reminders';
import type { ReminderRequest } from '@/lib/reminders';

const put = (requests: ReminderRequest[], now: number) =>
  void getAppReminderEngine().reconcile(FOOD_REMINDER_TYPE.id, foodReminderRange(now), requests);

/**
 * Mounted once beside the signed-in screens, inside FoodProvider. Renders nothing. It makes the
 * phone's waiting Food reminder match what was logged. With Food off it only removes what an
 * earlier build may have left.
 */
export function FoodReminders() {
  return isFoodBuildEnabled() ? <FoodOn /> : <FoodOff />;
}

function FoodOff() {
  useEffect(() => {
    if (isRemindersBuildEnabled()) put([], Date.now());
  }, []);
  return null;
}

function FoodOn() {
  const food = useOptionalFood();
  const { account } = usePlanning();
  const { ready, on, time } = useFoodReminderChoice(account);
  const { sleep } = useReminderSettings(account);
  const revision = useReminderRevision();
  const pathname = usePathname();
  const isOff = !food || food.off;
  const isKnown = Boolean(food?.overview);
  const settings = food?.overview?.settings;
  const entries = food?.entries;
  const today = food?.today;
  const zone = food?.zone;
  /** Undefined: not known, so the waiting reminder stays as it is. */
  const plan = useMemo(() => {
    if (isOff || (ready && !on)) return () => [];
    if (!ready || !isKnown) return undefined;
    if (!settings || !entries || !today || !zone) return () => [];
    return (now: number) =>
      foodReminders(
        { entries, settings, today },
        time,
        zone,
        now,
        sleep && ((minute) => isAsleep(minute, minutesOf(sleep.to), minutesOf(sleep.from))),
      );
  }, [entries, isKnown, isOff, on, ready, settings, sleep, time, today, zone]);
  const latest = useRef(plan);
  latest.current = plan;
  useEffect(() => {
    if (!isRemindersBuildEnabled() || !plan) return;
    const now = Date.now();
    put(plan(now), now);
    // The path covers coming back from the notification permission screen.
  }, [pathname, plan, revision]);
  useEffect(() => {
    if (!isRemindersBuildEnabled()) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !latest.current) return;
      const now = Date.now();
      put(latest.current(now), now);
    });
    return () => subscription.remove();
  }, []);
  return null;
}
