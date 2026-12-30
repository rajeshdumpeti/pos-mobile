import { ApiError } from '@/api';
import { createHttpClient } from '@/api/client';
import {
  entryFixture,
  overviewFixture,
  productFixture,
  settingsFixture,
  uuid,
} from '../testFixtures';
import { mapReadingFailure, mapSavingFailure, mapSendingProblem } from './failure';
import { createFoodPhoneStore } from './phoneStore';
import { createFoodService } from './service';
import { requireOverview } from './validation';

function setup(body: unknown, status = 200) {
  const fetchImpl = jest.fn().mockResolvedValue({
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  });
  return {
    fetchImpl,
    service: createFoodService(
      createHttpClient({ baseUrl: 'http://pos.test', fetchImpl: fetchImpl as never }),
    ),
  };
}
const calls = (fetchImpl: jest.Mock) =>
  fetchImpl.mock.calls.map(([url, init]) => [init.method, url]);

test('uses only its own paths', async () => {
  const read = setup(overviewFixture());
  await read.service.overview('token', 'America/New_York');
  expect(calls(read.fetchImpl)).toEqual([
    ['GET', 'http://pos.test/api/v1/food?timezone=America%2FNew_York'],
  ]);
  const entry = entryFixture(1, 'egg');
  const save = setup({ contract_version: '1.0', entries: [entry] });
  await save.service.saveEntries('token', 'UTC', [{ ...entry, is_new: true }]);
  expect(calls(save.fetchImpl)).toEqual([['PUT', 'http://pos.test/api/v1/food/entries']]);
  const goals = setup(settingsFixture());
  await goals.service.saveSettings('token', settingsFixture());
  expect(calls(goals.fetchImpl)).toEqual([['PUT', 'http://pos.test/api/v1/food/settings']]);
  const own = {
    id: uuid(5),
    name: 'Soup',
    unit_name: 'bowl',
    unit_milligrams: null,
    nutrients: entry.portion.nutrients,
  };
  const mine = setup(own);
  await mine.service.saveOwnFood('token', own);
  expect(calls(mine.fetchImpl)[0]![1]).toBe(`http://pos.test/api/v1/food/own-foods/${uuid(5)}`);
  expect(JSON.parse(mine.fetchImpl.mock.calls[0]![1].body)).not.toHaveProperty('id');
  const gone = setup(undefined, 204);
  await gone.service.deleteEntry('token', uuid(1));
  await gone.service.deleteMeal('token', uuid(2));
  await gone.service.deleteOwnFood('token', uuid(3));
  expect(calls(gone.fetchImpl)).toEqual([
    ['DELETE', `http://pos.test/api/v1/food/entries/${uuid(1)}`],
    ['DELETE', `http://pos.test/api/v1/food/meals/${uuid(2)}`],
    ['DELETE', `http://pos.test/api/v1/food/own-foods/${uuid(3)}`],
  ]);
});

test('reads the food of any week, with nothing else in the address', async () => {
  const entries = [entryFixture(1, 'egg')];
  const days = setup({ contract_version: '1.0', entries });
  expect(await days.service.entries('token', '2026-11-02', '2026-11-08')).toEqual(entries);
  expect(calls(days.fetchImpl)).toEqual([
    ['GET', 'http://pos.test/api/v1/food/entries?start_date=2026-11-02&end_date=2026-11-08'],
  ]);
  await expect(days.service.entries('token', 'today', '2026-11-08')).rejects.toMatchObject({
    category: 'configuration',
  });
});

test('searches packaged foods without the words in the address', async () => {
  const products = [productFixture(), productFixture({ unit_milligrams: null })];
  const search = setup({ contract_version: '1.0', products });
  expect(await search.service.searchProducts('token', 'quest bar')).toEqual(products);
  expect(calls(search.fetchImpl)).toEqual([
    ['POST', 'http://pos.test/api/v1/food/products/search'],
  ]);
  expect(JSON.parse(search.fetchImpl.mock.calls[0]![1].body)).toEqual({ text: 'quest bar' });
  const wrong = setup({ contract_version: '1.0', products: [{ ...products[0], name: '' }] });
  await expect(wrong.service.searchProducts('token', 'bar')).rejects.toThrow('Unexpected Food');
});

test('refuses an answer that it does not understand', () => {
  expect(() => requireOverview({ ...overviewFixture(), contract_version: '2.0' })).toThrow();
  const entry = entryFixture(1, 'egg');
  expect(() =>
    requireOverview(
      overviewFixture({
        entries: [{ ...entry, portion: { ...entry.portion, quantity_milli: 0 } }],
      }),
    ),
  ).toThrow();
});

test('says what went wrong, and what only waits', () => {
  const http = (code: string, status = 409) =>
    new ApiError('unexpected', 'x', { code, status } as never);
  expect(mapReadingFailure(http('food_not_enabled', 404)).kind).toBe('off');
  expect(mapReadingFailure(new ApiError('network', 'x')).message).toContain('still add food');
  expect(mapSavingFailure(http('food_limit_reached'))).toContain('Delete one first');
  expect(mapSendingProblem(new ApiError('network', 'x')).kind).toBe('waits');
  expect(mapSendingProblem(new ApiError('timeout', 'x')).kind).toBe('waits');
  expect(mapSendingProblem(http('food_entry_not_found')).kind).toBe('gone');
  expect(mapSendingProblem(http('food_goals_missing'))).toMatchObject({
    kind: 'refused',
    message: 'Set your goals first.',
  });
});

describe('the phone', () => {
  function memory() {
    const map = new Map<string, string>();
    return {
      map,
      getItem: async (key: string) => map.get(key) ?? null,
      setItem: async (key: string, value: string) => void map.set(key, value),
      removeItem: async (key: string) => void map.delete(key),
    };
  }
  const waiting = { entries: [{ entry: entryFixture(1, 'egg'), isNew: true }], deleted: [uuid(2)] };
  test('keeps what waits, for this account only, and nothing once it is sent', async () => {
    const box = memory();
    const store = createFoodPhoneStore(box);
    expect(await store.save('a', waiting)).toBe(true);
    expect(await store.load('a')).toEqual(waiting);
    expect((await store.load('b')).entries).toEqual([]);
    await store.save('a', { entries: [], deleted: [] });
    expect(box.map.size).toBe(0);
  });
  test('one broken food never takes the others with it', async () => {
    const box = memory();
    const store = createFoodPhoneStore(box);
    await store.save('a', waiting);
    const raw = JSON.parse(box.map.get('@pos/food/v1/a')!);
    box.map.set('@pos/food/v1/a', JSON.stringify({ ...raw, entries: [{}, ...raw.entries] }));
    expect((await store.load('a')).entries).toHaveLength(1);
    box.map.set('@pos/food/v1/a', '{broken');
    expect(await store.load('a')).toEqual({ entries: [], deleted: [] });
  });
  test('says when the phone is full', async () => {
    const store = createFoodPhoneStore({
      ...memory(),
      setItem: async () => {
        throw new Error('full');
      },
    });
    expect(await store.save('a', waiting)).toBe(false);
  });
});
