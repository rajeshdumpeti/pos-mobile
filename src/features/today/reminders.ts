import type { ReminderRequest, ReminderType } from '@/lib/reminders';

/** NTF-N2. Pure. One morning reminder, 8:00 AM on the phone's own clock. */
export const MORNING_REMINDER_TYPE: ReminderType = {
  id: 'today.plan_your_day',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Morning reminder',
};

export const MORNING_ENTITY_ID = 'daily';
export const MORNING_HOUR = 8;
export const MORNING_MINUTE = 0;

const MORNING_TEXT = 'Take a minute to plan your day.';

export function morningReminderRequest(
  at: { hour: number; minute: number } = { hour: MORNING_HOUR, minute: MORNING_MINUTE },
): ReminderRequest {
  return {
    typeId: MORNING_REMINDER_TYPE.id,
    entityId: MORNING_ENTITY_ID,
    trigger: { kind: 'daily', hour: at.hour, minute: at.minute },
    title: 'Good morning',
    body: MORNING_TEXT,
    privateBody: MORNING_TEXT,
    target: { screen: 'plan_today' },
  };
}
