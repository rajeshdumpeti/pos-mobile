import { createHttpClient } from '@/api/client';
import { MONDAY, ZONE, weekFixture } from '../testFixtures';
import { createReviewService, requireReviewWeek } from './service';

function setup(body: unknown) {
  const fetchImpl = jest.fn().mockResolvedValue({
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  });
  return {
    fetchImpl,
    service: createReviewService(
      createHttpClient({ baseUrl: 'http://pos.test', fetchImpl: fetchImpl as never }),
    ),
  };
}

test('reads and saves through its own allowed paths', async () => {
  const { service, fetchImpl } = setup(weekFixture());
  await service.week('token', MONDAY, ZONE);
  await service.changeWeek('token', MONDAY, ZONE, { note: 'Good', proud: null });
  await service.changeDay('token', '2027-01-20', ZONE, { good_title: 'Demo' });
  await service.leaveOut('token', 'water_training', true, MONDAY, ZONE);
  expect(fetchImpl.mock.calls.map(([url, init]) => [init.method, url])).toEqual([
    ['GET', `http://pos.test/api/v1/review/weeks/${MONDAY}?timezone=America%2FNew_York`],
    ['PATCH', `http://pos.test/api/v1/review/weeks/${MONDAY}`],
    ['PATCH', 'http://pos.test/api/v1/review/days/2027-01-20'],
    ['PUT', 'http://pos.test/api/v1/review/observations/water_training'],
  ]);
  expect(JSON.parse(fetchImpl.mock.calls[1]![1].body)).toEqual({
    timezone: ZONE,
    note: 'Good',
    proud: null,
  });
});

test.each([
  ['another contract', { contract_version: '2.0' }],
  [
    'an empty glass as a record',
    { water: { glass_count: 8, days: [{ local_date: MONDAY, filled_count: 0 }] } },
  ],
  ['missing days', { coming_days: [] }],
  ['another week', { week_start: '2027-01-11' }],
])('refuses %s', (_name, changes) => {
  expect(() => requireReviewWeek({ ...weekFixture(), ...changes }, MONDAY)).toThrow(
    'The Review response was invalid.',
  );
});
