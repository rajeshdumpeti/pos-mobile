import type { ReminderRequest, ReminderType } from '@/lib/reminders';

/** The person finished a set, so the end of the rest is a time they chose. */
export const REST_REMINDER_TYPE: ReminderType = {
  id: 'workout.rest',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Rest between sets',
};
/** While the gym screen is open it says so itself, a moment earlier. */
const LATER_MS = 1_500;

/** Pure. What should be waiting now. The words never say what someone trains. */
export function restReminder(
  restUntil: number | null,
  now: number,
  watching: boolean,
): ReminderRequest[] {
  if (restUntil === null || restUntil + (watching ? 0 : LATER_MS) <= now) return [];
  return [
    {
      typeId: REST_REMINDER_TYPE.id,
      entityId: 'rest',
      trigger: { kind: 'at', instant: new Date(restUntil + LATER_MS).toISOString() },
      title: 'Rest is over',
      body: 'Ready for the next set?',
      privateBody: 'Your timer in POS has ended.',
      target: { screen: 'training' },
    },
  ];
}
