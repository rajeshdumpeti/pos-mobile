import { createReminderEngine } from '@/lib/reminders';
import { dayFixture, programFixture, uuid } from '../testFixtures';
import {
  CHECK_IN_REMINDER_TYPE,
  HABIT_REMINDER_TYPE,
  programReminders,
  reminderRange,
} from './reminders';

const ZONE = 'America/New_York';
// 2:00 PM on Monday, January 18, 2027.
const NOW = Date.parse('2027-01-18T19:00:00Z');
const times = (list: { trigger: unknown }[]) =>
  list.map((item) => (item.trigger as { instant: string }).instant);

test('habits for three days, check-ins for seven, at local times', () => {
  const { habits, checkIns } = programReminders(programFixture(), ZONE, NOW);
  // Today's walk is done and its time has passed.
  expect(habits.map((item) => `${item.title} ${item.entityId.slice(-10)}`)).toEqual([
    'Workout 2027-01-18',
    'Workout 2027-01-19',
    'Walk 2027-01-19',
    'Workout 2027-01-20',
    'Walk 2027-01-20',
  ]);
  expect(times(habits)[0]).toBe('2027-01-18T22:30:00.000Z');
  expect(habits[2]!.body).toBe('20 min. Tap to mark it done.');
  expect(checkIns).toHaveLength(7);
  expect(times(checkIns)[0]).toBe('2027-01-19T02:30:00.000Z');
});

test('no habit reminder on a rest day, or once it is answered', () => {
  const saturday = programFixture({ local_date: '2027-01-23', loggable_days: [] });
  const list = programReminders(saturday, ZONE, Date.parse('2027-01-23T05:00:00Z')).habits;
  expect(list.filter((item) => item.title === 'Workout').map((item) => item.entityId)).toEqual([
    `${uuid(102)}.2027-01-25`,
  ]);
  const said = programFixture({ loggable_days: [dayFixture([1, 2])] });
  expect(programReminders(said, ZONE, NOW).habits[0]!.entityId).toContain('2027-01-19');
});

test('no check-in reminder today after checking in', () => {
  const program = programFixture({
    loggable_days: [dayFixture([], { checked_in_at: '2027-01-18T18:00:00Z' })],
  });
  expect(programReminders(program, ZONE, NOW).checkIns[0]!.entityId).toBe('2027-01-19');
});

test('nothing while paused, finished or without a program, and nothing after the last day', () => {
  for (const status of ['paused', 'finished', 'ended'] as const)
    expect(programReminders(programFixture({ status }), ZONE, NOW)).toEqual({
      habits: [],
      checkIns: [],
    });
  expect(programReminders(null, ZONE, NOW).habits).toEqual([]);
  const ending = programFixture({ end_date: '2027-01-19' });
  expect(programReminders(ending, ZONE, NOW).checkIns).toHaveLength(2);
});

test('the evening reminder keeps its wall-clock time across a clock change', () => {
  const program = programFixture({ local_date: '2027-03-13', loggable_days: [] });
  const list = times(programReminders(program, ZONE, Date.parse('2027-03-13T12:00:00Z')).checkIns);
  expect(list.slice(0, 2)).toEqual(['2027-03-14T02:30:00.000Z', '2027-03-15T01:30:00.000Z']);
});

test('the shared engine accepts every request and never sees personal text in the data', async () => {
  const scheduled: { id: string; data: string }[] = [];
  const engine = createReminderEngine({
    types: [HABIT_REMINDER_TYPE, CHECK_IN_REMINDER_TYPE],
    getAccountId: () => uuid(9),
    now: () => NOW,
    adapters: {
      local: {
        schedule: async (id, request) => {
          scheduled.push({ id, data: JSON.stringify(request.data) });
          return { ok: true };
        },
        cancel: async () => ({ ok: true }),
        listPending: async () => ({ ok: true, items: [] }),
      },
    },
    checkPermission: async () => true,
    settings: { isTypeEnabled: () => true, hideTitles: () => false },
  });
  const { habits, checkIns } = programReminders(programFixture(), ZONE, NOW);
  const range = reminderRange(NOW);
  expect((await engine.reconcile(HABIT_REMINDER_TYPE.id, range, habits)).counts?.scheduled).toBe(5);
  expect(
    (await engine.reconcile(CHECK_IN_REMINDER_TYPE.id, range, checkIns)).counts?.scheduled,
  ).toBe(7);
  expect(scheduled.map((item) => item.data).join()).not.toContain('Workout');
});
