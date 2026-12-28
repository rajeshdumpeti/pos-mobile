import { overviewFixture, workoutFixture } from '../testFixtures';
import { COPY_PREFIX, createPlanCopy } from './planCopy';

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => void map.set(key, value),
    removeItem: async (key: string) => void map.delete(key),
    getAllKeys: async () => [...map.keys()],
    multiRemove: async (keys: readonly string[]) => keys.forEach((key) => map.delete(key)),
  };
}
const overview = overviewFixture({
  recent_workouts: [workoutFixture('2027-01-15', { note: 'My knee hurt' })],
  rest_notes: [{ local_date: '2027-01-16', feeling: 'fresh', note: 'Slept badly' }],
});

test('keeps the plan and the numbers, never what people wrote', async () => {
  const storage = memory();
  const copy = createPlanCopy(storage);
  await copy.save('a', overview);
  expect([...storage.map.values()].join()).not.toMatch(/knee|badly|fresh/);
  const back = await copy.load('a');
  expect(back?.plan).toEqual(overview.plan);
  expect(back?.recent_workouts[0]).toEqual({ ...overview.recent_workouts[0], note: null });
  expect(await copy.load('b')).toBeNull();
});
test('something broken or from another version is nothing', async () => {
  const storage = memory();
  const copy = createPlanCopy(storage);
  for (const text of ['nonsense', '{}', JSON.stringify({ ...overview, contract_version: '9' })]) {
    storage.map.set(`${COPY_PREFIX}a`, text);
    expect(await copy.load('a')).toBeNull();
  }
});
test('clearing leaves the account that is signed in and everything that is not a copy', async () => {
  const storage = memory();
  const copy = createPlanCopy(storage);
  storage.map.set('@pos/workout/v1/a', 'unsent');
  await copy.save('a', overview);
  await copy.save('b', overview);
  await copy.clear('b');
  expect([...storage.map.keys()]).toEqual(['@pos/workout/v1/a', `${COPY_PREFIX}b`]);
  // A write that was asked for before the sign-out can't come back after it.
  void copy.save('b', overview);
  await copy.clear();
  expect([...storage.map.keys()]).toEqual(['@pos/workout/v1/a']);
});
