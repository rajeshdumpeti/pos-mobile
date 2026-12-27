import { createHttpClient } from '@/api/client';
import { waterFixture } from '../testFixtures';
import { createWaterService, requireWater } from './service';

function setup(body: unknown) {
  const fetchImpl = jest.fn().mockResolvedValue({
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  });
  return {
    fetchImpl,
    service: createWaterService(
      createHttpClient({ baseUrl: 'http://pos.test', fetchImpl: fetchImpl as never }),
    ),
  };
}

test('reads and saves through its own allowed paths', async () => {
  const { service, fetchImpl } = setup(waterFixture([1, 3]));
  await service.get('token', 'America/New_York');
  await service.setDay('token', '2027-01-18', new Set([3, 1]), 'America/New_York');
  expect(fetchImpl.mock.calls.map(([url, init]) => [init.method, url])).toEqual([
    ['GET', 'http://pos.test/api/v1/water?timezone=America%2FNew_York'],
    ['PUT', 'http://pos.test/api/v1/water/days/2027-01-18'],
  ]);
  expect(JSON.parse(fetchImpl.mock.calls[1]![1].body)).toEqual({
    timezone: 'America/New_York',
    filled_glasses: [1, 3],
  });
});

test.each([
  ['a glass that does not exist', { filled_glasses: [9] }],
  ['a glass twice', { filled_glasses: [1, 1] }],
  ['a count that disagrees with the day', { filled_glasses: [1] }],
  ['another contract', { contract_version: '2.0' }],
  ['a missing day', { days: [] }],
])('refuses %s', (_name, changes) => {
  expect(() => requireWater({ ...waterFixture(), ...changes })).toThrow(
    'Unexpected Water response.',
  );
});
