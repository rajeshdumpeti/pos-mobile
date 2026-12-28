import { clockLabel, createReminderChoice, minutesOf } from './reminderChoice';

function memory(text?: string) {
  const map = new Map<string, string>(text ? [['@pos/workout/reminder/v1/a', text]] : []);
  return {
    map,
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => void map.set(key, value),
  };
}
test('off until someone turns it on, and kept for each account', async () => {
  const storage = memory();
  const store = createReminderChoice(storage);
  await store.load('a');
  expect(store.get('a')).toEqual({ on: false, time: '17:30', names: true, ready: true });
  await store.change('a', { on: true, time: '06:45' });
  await store.change('a', { names: false });
  const again = createReminderChoice(storage);
  await again.load('a');
  expect(again.get('a')).toEqual({ on: true, time: '06:45', names: false, ready: true });
  await again.load('b');
  expect(again.get('b').on).toBe(false);
});
test('a broken value never turns it on or breaks the time', async () => {
  for (const text of ['nonsense', 'null', '{"on":"yes","time":"25:99"}']) {
    const store = createReminderChoice(memory(text));
    await store.load('a');
    expect(store.get('a')).toMatchObject({ on: false, time: '17:30' });
  }
});
test('times read like on the phone', () => {
  expect(clockLabel('17:30')).toMatch(/^5:30\sPM$/);
  expect(minutesOf('06:45')).toBe(405);
});
