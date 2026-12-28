import { ApiError, createHttpClient } from '@/api';
import { overviewFixture, planFixture } from '../testFixtures';
import { draftFromPlan, planBody } from '../logic/draft';
import { mapWorkoutFailure } from './failure';
import { createWorkoutService } from './service';

const zone = 'America/New_York';
const answering = (body: unknown) => {
  const fetchImpl = jest.fn(async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => body,
    text: async () => JSON.stringify(body),
  }));
  const request = createHttpClient({
    baseUrl: 'https://api.test',
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });
  return { fetchImpl, request, service: createWorkoutService(request) };
};
const urlOf = (fetchImpl: jest.Mock) => String(fetchImpl.mock.calls[0]![0]);

it('reads, saves and deletes on the agreed addresses only', async () => {
  const { fetchImpl, service } = answering(overviewFixture());
  await service.overview('token', zone);
  expect(urlOf(fetchImpl)).toBe('https://api.test/api/v1/workout?timezone=America%2FNew_York');
  fetchImpl.mockClear();
  await service.savePlan('token', planBody(draftFromPlan(planFixture()), zone));
  expect(urlOf(fetchImpl)).toBe('https://api.test/api/v1/workout/plan');
  fetchImpl.mockClear();
  await service.deletePlan('token', zone, 3);
  expect(urlOf(fetchImpl)).toBe(
    'https://api.test/api/v1/workout/plan?timezone=America%2FNew_York&expected_version=3',
  );
});

it.each([
  ['a missing version', { method: 'DELETE', query: { timezone: zone } }],
  ['a version on a save', { method: 'PUT', query: { timezone: zone, expected_version: 1 } }],
  ['version zero', { method: 'DELETE', query: { timezone: zone, expected_version: 0 } }],
] as const)('refuses %s', async (_name, input) => {
  const { fetchImpl, request } = answering(overviewFixture());
  await expect(
    request({ path: '/api/v1/workout/plan', expectedStatuses: [200], ...input }),
  ).rejects.toMatchObject({ category: 'configuration' });
  expect(fetchImpl).not.toHaveBeenCalled();
});

it.each([
  ['nothing', null],
  ['another contract', { ...overviewFixture(), contract_version: '2.0' }],
  ['a plan without workouts', overviewFixture({ plan: planFixture({ sessions: [] }) })],
  ['a wrong date', overviewFixture({ local_date: 'soon' })],
])('never shows an answer with %s', async (_name, body) => {
  await expect(answering(body).service.overview('token', zone)).rejects.toMatchObject({
    category: 'invalidResponse',
  });
});

it('has plain words for every problem', () => {
  const failed = (status: number, code: string) =>
    mapWorkoutFailure(new ApiError('http', 'x', { status, code, requestId: 'req-1' }));
  expect(failed(404, 'workout_not_enabled').kind).toBe('off');
  expect(failed(409, 'workout_version_conflict')).toMatchObject({
    kind: 'conflict',
    requestId: 'req-1',
  });
  expect(failed(422, 'request_validation_failed').message).toMatch('Nothing was saved');
  expect(mapWorkoutFailure(new ApiError('timeout', 'x')).kind).toBe('unsure');
  expect(mapWorkoutFailure(new Error('x')).kind).toBe('other');
  expect(mapWorkoutFailure(new ApiError('network', 'x'), true).message).toBe(
    'No signal. This is what you last saw here.',
  );
});
