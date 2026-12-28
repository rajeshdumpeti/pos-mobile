import { createDefaultSettingsReader, createReminderEngine } from '@/lib/reminders';
import { overviewFixture } from '../testFixtures';
import { TRAINING_REMINDER_TYPE, trainingReminderRange, trainingReminders } from './dayReminder';
import { REST_REMINDER_TYPE, restReminder } from './restReminder';
import { buildSchedule } from './schedule';

test('the real engine takes both kinds of messages', async () => {
  const now = Date.parse('2027-01-18T14:00:00Z');
  const schedule = jest.fn(async () => ({ ok: true as const }));
  const engine = createReminderEngine({
    types: [TRAINING_REMINDER_TYPE, REST_REMINDER_TYPE],
    getAccountId: () => 'a',
    now: () => now,
    adapters: {
      local: {
        schedule,
        cancel: async () => ({ ok: true }),
        listPending: async () => ({ ok: true, items: [] }),
      },
    },
    checkPermission: async () => true,
    settings: createDefaultSettingsReader(),
  });
  const plan = buildSchedule(overviewFixture(), '2027-01-18', 'America/New_York');
  const days = trainingReminders(plan, { on: true, time: '17:30', names: true }, now);
  const range = trainingReminderRange(now);
  expect(await engine.reconcile(TRAINING_REMINDER_TYPE.id, range, days)).toMatchObject({
    ok: true,
    counts: { scheduled: 3 },
  });
  const rest = restReminder(now + 90_000, now, true);
  expect(await engine.reconcile(REST_REMINDER_TYPE.id, range, rest)).toMatchObject({
    ok: true,
    counts: { scheduled: 1 },
  });
  expect(schedule).toHaveBeenCalledTimes(4);
});
