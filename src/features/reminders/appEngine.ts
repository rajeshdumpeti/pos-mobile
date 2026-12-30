import { createReminderEngine, type ReminderEngine } from '@/lib/reminders';
import { ITEM_REMINDER_TYPE } from '@/features/plan/reminders';
import { MORNING_REMINDER_TYPE } from '@/features/today/reminders';
import { FOCUS_REMINDER_TYPE } from '@/features/focus/logic/reminders';
import { FOOD_REMINDER_TYPE } from '@/features/food/logic/reminders';
import { TRAINING_REMINDER_TYPE } from '@/features/workout/logic/dayReminder';
import { REST_REMINDER_TYPE } from '@/features/workout/logic/restReminder';
import { WATER_REMINDER_TYPE } from '@/features/water/logic/reminders';
import { CHECK_IN_REMINDER_TYPE, HABIT_REMINDER_TYPE } from '@/features/programs/logic/reminders';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { localReminderAdapter } from '@/services/reminders';
import { createReminderSettingsReader } from './settings';

/** Authorization values that allow a reminder to be shown. */
export const ALLOWED_AUTHORIZATION = new Set(['authorized', 'provisional', 'ephemeral']);

/** Built from the existing permission adapter. The engine itself never imports it. */
export async function isNotificationAllowed(): Promise<boolean> {
  return ALLOWED_AUTHORIZATION.has((await notificationPermissionAdapter.check()).authorization);
}

let account: string | null = null;
let engine: ReminderEngine | undefined;

/** The one account reminders may be scheduled for. Null cancels the right to schedule at once. */
export function setReminderAccount(next: string | null): void {
  account = next;
}
export const getReminderAccount = () => account;

/** One engine for the whole app, so its queue orders every operation, including sign-out cleanup. */
export function getAppReminderEngine(): ReminderEngine {
  engine ??= createReminderEngine({
    types: [
      ITEM_REMINDER_TYPE,
      MORNING_REMINDER_TYPE,
      HABIT_REMINDER_TYPE,
      CHECK_IN_REMINDER_TYPE,
      WATER_REMINDER_TYPE,
      FOCUS_REMINDER_TYPE,
      REST_REMINDER_TYPE,
      TRAINING_REMINDER_TYPE,
      FOOD_REMINDER_TYPE,
    ],
    getAccountId: () => account,
    now: () => Date.now(),
    adapters: { local: localReminderAdapter },
    checkPermission: isNotificationAllowed,
    settings: createReminderSettingsReader(() => account),
  });
  return engine;
}
