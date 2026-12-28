import { TODAY, exerciseFixture, overviewFixture, uuid } from '../testFixtures';
import { begin, finish, setDone } from '../logic/training';
import { createPhoneStore, nothingOnPhone } from './phoneStore';

const T = Date.parse('2027-01-18T19:00:00Z');
const training = setDone(
  begin(
    { id: uuid(11), name: 'Upper body', exercises: [exerciseFixture()] },
    {
      facts: overviewFixture(),
      today: TODAY,
      unit: 'kg',
      id: uuid(1),
      now: T,
      zone: 'UTC',
      restSeconds: 90,
      takesTurn: true,
    },
  ),
  0,
  true,
  T,
);
const waiting = { id: uuid(2), body: finish(training, T + 60_000) };
function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => void map.set(key, value),
    removeItem: async (key: string) => void map.delete(key),
  };
}

test('everything comes back exactly, only for its own account', async () => {
  const store = createPhoneStore(memory());
  const all = { training, unsent: [waiting], restSeconds: 120 };
  expect(await store.save('a', all)).toBe(true);
  expect(await store.load('a')).toEqual(all);
  expect(await store.load('b')).toEqual(nothingOnPhone);
});
test('nothing is kept once everything is sent', async () => {
  const storage = memory();
  const store = createPhoneStore(storage);
  await store.save('a', { ...nothingOnPhone, unsent: [waiting] });
  await store.save('a', nothingOnPhone);
  expect(storage.map.size).toBe(0);
});
test('a broken part never takes a finished workout with it', async () => {
  const storage = memory();
  const store = createPhoneStore(storage);
  storage.map.set(
    '@pos/workout/v1/a',
    JSON.stringify({
      v: 1,
      training: { id: 'x' },
      unsent: [{ id: 'y' }, waiting],
      restSeconds: -4,
    }),
  );
  expect(await store.load('a')).toEqual({ training: null, unsent: [waiting], restSeconds: null });
  for (const text of ['nonsense', 'null', '{"v":2}']) {
    storage.map.set('@pos/workout/v1/a', text);
    expect(await store.load('a')).toEqual(nothingOnPhone);
  }
});
test('writes stay in order, and a full phone is said', async () => {
  const storage = memory();
  let slow = true;
  const setItem = storage.setItem;
  storage.setItem = async (key, value) => {
    if (slow) {
      slow = false;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return setItem(key, value);
  };
  const store = createPhoneStore(storage);
  void store.save('a', { ...nothingOnPhone, restSeconds: 60 });
  await store.save('a', { ...nothingOnPhone, restSeconds: 120 });
  expect((await store.load('a')).restSeconds).toBe(120);
  storage.setItem = async () => {
    throw new Error('full');
  };
  expect(await store.save('a', { ...nothingOnPhone, restSeconds: 90 })).toBe(false);
});
