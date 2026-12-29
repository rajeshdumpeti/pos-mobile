import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { isRemindersBuildEnabled } from '@/config/env';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { useReminderRevision } from '@/features/reminders/settings';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useReminderChoice } from './data/reminderChoice';
import { useWorkout } from './data/useWorkout';
import {
  TRAINING_REMINDER_TYPE,
  trainingReminderRange,
  trainingReminders,
  type ReminderChoice,
} from './logic/dayReminder';
import type { Schedule } from './logic/schedule';
import { useTraining } from './TrainingContext';

type Wanted = { schedule: Schedule; choice: ReminderChoice; going: boolean } | null;
/** `null` takes every waiting one back. */
export async function setTrainingReminders(wanted: Wanted) {
  const now = Date.now();
  await getAppReminderEngine().reconcile(
    TRAINING_REMINDER_TYPE.id,
    trainingReminderRange(now),
    wanted ? trainingReminders(wanted.schedule, wanted.choice, now, wanted.going) : [],
  );
}

/**
 * Makes the phone's waiting training reminders match the plan. It lives inside the training
 * provider, so a workout that is still on the phone already counts as done.
 */
export function TrainingReminders() {
  const { account } = usePlanning();
  const { ready, on } = useReminderChoice(account);
  if (!isRemindersBuildEnabled() || !ready) return null;
  return on ? <On account={account} /> : <Off />;
}
function Off() {
  useEffect(() => void setTrainingReminders(null), []);
  return null;
}
function On({ account }: { account: string }) {
  const { time, names } = useReminderChoice(account);
  const { schedule, off } = useWorkout();
  const { training, ready } = useTraining();
  const pathname = usePathname();
  const revision = useReminderRevision();
  const going = Boolean(training);
  // Only an answer changes them: a failed read leaves them alone.
  const wanted: Wanted | undefined = off
    ? null
    : schedule && ready
      ? { schedule, choice: { on: true, time, names }, going }
      : undefined;
  const latest = useRef(wanted);
  latest.current = wanted;
  useEffect(() => {
    if (latest.current !== undefined) void setTrainingReminders(latest.current);
    // The path covers coming back from the page that asks for notifications.
  }, [going, names, off, pathname, ready, revision, schedule, time]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && latest.current !== undefined)
        void setTrainingReminders(latest.current);
    });
    return () => subscription.remove();
  }, []);
  return null;
}
