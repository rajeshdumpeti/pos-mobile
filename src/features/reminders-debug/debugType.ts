import {
  createDefaultSettingsReader,
  createReminderEngine,
  type ReminderEngine,
  type ReminderRequest,
  type ReminderType,
} from '@/lib/reminders';
import { MORNING_REMINDER_TYPE } from '@/features/today/reminders';
import { localReminderAdapter } from '@/services/reminders';

/** Registered only by the developer screen. No product module may use it. */
export const DEBUG_REMINDER_TYPE: ReminderType = {
  id: 'ntf_debug_test',
  timing: 'user',
  route: 'local',
  defaultEnabled: true,
  settingsLabel: 'Developer test reminder',
};

const ALLOWED = new Set(['authorized', 'provisional', 'ephemeral']);

/** Built from the existing permission adapter, which the engine itself never imports. */
export function createDebugEngine(deps: {
  getAccountId: () => string | null;
  checkAuthorization: () => Promise<string>;
}): ReminderEngine {
  return createReminderEngine({
    types: [DEBUG_REMINDER_TYPE, MORNING_REMINDER_TYPE],
    getAccountId: deps.getAccountId,
    now: () => Date.now(),
    adapters: { local: localReminderAdapter },
    checkPermission: async () => ALLOWED.has(await deps.checkAuthorization()),
    settings: createDefaultSettingsReader(),
  });
}

export function debugRequest(
  entityId: string,
  trigger: ReminderRequest['trigger'],
): ReminderRequest {
  return {
    typeId: DEBUG_REMINDER_TYPE.id,
    entityId,
    trigger,
    title: 'POS test reminder',
    body: 'Developer test. Nothing to do.',
    privateBody: 'You have a reminder.',
    target: { screen: 'plan_today' },
  };
}
