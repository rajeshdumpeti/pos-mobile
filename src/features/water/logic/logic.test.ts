import { createDefaultSettingsReader, createReminderEngine } from '@/lib/reminders';
import { evaluatePosTiming } from '@/lib/reminders/policy';
import { WATER_REMINDER_TYPE, waterReminderRange, waterReminders } from './reminders';
import { compliment, glassesDue, historyLine, waterLine } from './words';

const at = (hour: number, minute = 0) => hour * 60 + minute;

test('the pace starts at 8 AM and never asks for more than eight', () => {
  expect([at(7, 59), at(8), at(11), at(14), at(17), at(21), at(23, 59)].map(glassesDue)).toEqual([
    0, 1, 2, 4, 6, 8, 8,
  ]);
});

test.each([
  ['the first glass of the morning', 0, at(7), 'Good morning. Wake up with a glass.'],
  ['keeping up', 2, at(11), 'Nice. You’re keeping up.'],
  ['a little behind', 3, at(14), 'Time for a sip.'],
  ['far behind', 1, at(14), 'A cool glass would feel good now.'],
  ['nothing yet by noon', 0, at(12), 'A fresh glass is waiting for you.'],
  ['late, whatever the count', 2, at(20), 'Enough for today. Sleep well.'],
  ['the middle of the night', 0, at(2), 'Rest well. Water can wait till morning.'],
  ['all done', 8, at(12), 'All 8. You looked after yourself today.'],
])('the card line for %s', (_name, count, minutes, line) => {
  expect(waterLine(count, minutes)).toBe(line);
});

test('every glass has its own compliment', () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8].map(compliment);
  expect(new Set(all).size).toBe(8);
  expect(all[7]).toBe('All 8. You did it.');
});

test('history is always kind and never says 0 days', () => {
  expect(historyLine([8, 8, 1])).toBe('You drank all 8 on 2 days. That’s real care.');
  expect(historyLine([8, 0, 1])).toBe('You drank all 8 on 1 day. That’s real care.');
  expect(historyLine([7, 0, 1])).toBe('Every glass counts. Keep going.');
  expect(historyLine([0, 0, 0])).toBe('A fresh start. One glass is enough to begin.');
});

describe('reminders', () => {
  const ZONE = 'America/New_York';
  const now = Date.parse('2027-01-18T14:00:00Z'); // 9 AM
  const ids = (count: number, from = now) =>
    waterReminders({ local_date: '2027-01-18', count }, ZONE, from).map((item) => item.entityId);
  const tomorrow = ['2027-01-19.11', '2027-01-19.14', '2027-01-19.17'];

  it('nudges only at the times when this many glasses would be behind', () => {
    expect(ids(0)).toEqual(['2027-01-18.11', '2027-01-18.14', '2027-01-18.17', ...tomorrow]);
    expect(ids(2)).toEqual(['2027-01-18.14', '2027-01-18.17', ...tomorrow]);
    expect(ids(6)).toEqual(tomorrow);
    expect(ids(8)).toEqual(tomorrow);
  });

  it('skips times that have passed and stays inside the range it owns', () => {
    const late = Date.parse('2027-01-18T20:00:00Z'); // 3 PM
    expect(ids(0, late)).toEqual(['2027-01-18.17', ...tomorrow]);
    const range = waterReminderRange(now);
    for (const { trigger } of waterReminders({ local_date: '2027-01-18', count: 0 }, ZONE, now)) {
      const instant = trigger.kind === 'at' ? trigger.instant : '';
      expect(instant > range.from && instant < range.to).toBe(true);
    }
  });

  it('is really planned by the real engine', async () => {
    const schedule = jest.fn(async () => ({ ok: true as const }));
    const engine = createReminderEngine({
      types: [WATER_REMINDER_TYPE],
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
    const wanted = waterReminders({ local_date: '2027-01-18', count: 0 }, ZONE, now);
    expect(
      await engine.reconcile(WATER_REMINDER_TYPE.id, waterReminderRange(now), wanted),
    ).toMatchObject({ ok: true, counts: { scheduled: 6 } });
    expect(schedule).toHaveBeenCalledTimes(6);
  });

  it('never rings at night and never more than three times a day', () => {
    const days = new Map<string, number>();
    for (const { entityId } of waterReminders({ local_date: '2027-01-18', count: 0 }, ZONE, now)) {
      const [day, hour] = entityId.split('.') as [string, string];
      const sentToday = days.get(day) ?? 0;
      expect(evaluatePosTiming({ localHour: Number(hour), localMinute: 0, sentToday })).toEqual({
        allowed: true,
      });
      days.set(day, sentToday + 1);
    }
  });

  it('carries no count, and opens Today', () => {
    const [first] = waterReminders({ local_date: '2027-01-18', count: 1 }, ZONE, now);
    expect(first).toMatchObject({
      typeId: WATER_REMINDER_TYPE.id,
      trigger: { kind: 'at', instant: '2027-01-18T16:00:00.000Z' },
      target: { screen: 'today' },
    });
    expect(`${first!.title}${first!.body}${first!.privateBody}`).not.toMatch(/\d/);
  });
});

test('no reminder comes while the person sleeps', () => {
  const now = Date.parse('2027-01-18T06:00:00Z');
  const today = { local_date: '2027-01-18', count: 0 };
  const hours = (asleep?: (minute: number) => boolean) =>
    waterReminders(today, 'UTC', now, asleep).map(({ entityId }) => entityId.split('.')[1]);
  expect(new Set(hours())).toEqual(new Set(['11', '14', '17']));
  // Works at night, sleeps from 8 AM to 4 PM.
  expect(new Set(hours((minute) => minute >= 480 && minute < 960))).toEqual(new Set(['17']));
});
