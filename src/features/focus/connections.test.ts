import { createReminderEngine, parseReminderTap, REMINDER_DATA_VERSION } from '@/lib/reminders';
import { targetToRoute } from '@/features/reminders/tapHandling';
import { readPending } from '@/services/reminders/localAdapter';
import { FOCUS_REMINDER_TYPE, focusReminders } from './logic/reminders';
import { start } from './logic/timer';

const T = Date.parse('2026-12-22T15:00:00Z');
const ID = `pos.v1:acc:${FOCUS_REMINDER_TYPE.id}:round`;
const data = {
  v: REMINDER_DATA_VERSION,
  typeId: FOCUS_REMINDER_TYPE.id,
  entityId: 'round',
  instant: '2026-12-22T15:25:00.000Z',
  target: { screen: 'focus' },
};

test('a tap on the message opens the timer', () => {
  const target = parseReminderTap({ identifier: ID, data }, 'acc');
  expect(target).toEqual({ screen: 'focus' });
  expect(targetToRoute(target!, '2026-12-22', 'n')).toEqual({ pathname: '/(app)/focus' });
});

test('the phone keeps both messages, and a pause takes both back', async () => {
  const waiting = new Map<string, unknown>();
  const engine = createReminderEngine({
    types: [FOCUS_REMINDER_TYPE],
    getAccountId: () => 'acc',
    now: () => T,
    adapters: {
      local: {
        schedule: async (id, request) => (waiting.set(id, request.data), { ok: true }),
        cancel: async (id) => (waiting.delete(id), { ok: true }),
        // Read back like the real phone does: an unknown target would be invisible here.
        listPending: async () => ({
          ok: true,
          items: [...waiting].flatMap(([id, value]) => readPending(id, value) ?? []),
        }),
      },
    },
    checkPermission: async () => true,
    settings: { isTypeEnabled: () => true, hideTitles: () => false },
  });
  const range = { from: new Date(T).toISOString(), to: new Date(T + 86_400_000).toISOString() };
  const focus = start(null, { what: 'x', itemId: null }, 25, 'r1', T);
  await engine.reconcile(FOCUS_REMINDER_TYPE.id, range, focusReminders(focus, T, true));
  expect([...waiting.keys()]).toEqual([ID, `pos.v1:acc:${FOCUS_REMINDER_TYPE.id}:nudge`]);
  await engine.reconcile(FOCUS_REMINDER_TYPE.id, range, []);
  expect(waiting.size).toBe(0);
});
