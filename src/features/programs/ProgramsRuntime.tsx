import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { isProgramsBuildEnabled, isRemindersBuildEnabled } from '@/config/env';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { useReminderRevision } from '@/features/reminders/settings';
import { resolveTimeZone } from '@/features/today/time';
import { useProgramsFreshness, useProgramsOverview } from './data/usePrograms';
import {
  CHECK_IN_REMINDER_TYPE,
  HABIT_REMINDER_TYPE,
  programReminders,
  reminderRange,
} from './logic/reminders';
import type { Program } from './types';

async function setReminders(program: Program | null) {
  const now = Date.now();
  const zone = resolveTimeZone();
  if (!zone) return;
  const engine = getAppReminderEngine();
  const range = reminderRange(now);
  const { habits, checkIns } = programReminders(program, zone, now);
  await engine.reconcile(HABIT_REMINDER_TYPE.id, range, habits);
  await engine.reconcile(CHECK_IN_REMINDER_TYPE.id, range, checkIns);
}

/**
 * Mounted once beside the signed-in screens. Renders nothing. It keeps the shared Programs answer
 * fresh and makes the phone's waiting reminders match it. With the switch off it only removes
 * reminders an earlier build may have left.
 */
export function ProgramsRuntime() {
  return isProgramsBuildEnabled() ? <ProgramsOn /> : <ProgramsOff />;
}

function ProgramsOff() {
  useEffect(() => {
    if (isRemindersBuildEnabled()) void setReminders(null);
  }, []);
  return null;
}

function ProgramsOn() {
  useProgramsFreshness();
  const { overview, off } = useProgramsOverview();
  const pathname = usePathname();
  const revision = useReminderRevision();
  // Only a confirmed answer may change reminders. A failed read leaves them alone.
  const program = off ? null : overview ? overview.current : undefined;
  const latest = useRef(program);
  latest.current = program;
  useEffect(() => {
    if (!isRemindersBuildEnabled() || program === undefined) return;
    void setReminders(program);
    // The path covers coming back from the notification permission screen.
  }, [program, pathname, revision]);
  useEffect(() => {
    if (!isRemindersBuildEnabled()) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && latest.current !== undefined) void setReminders(latest.current);
    });
    return () => subscription.remove();
  }, []);
  return null;
}
