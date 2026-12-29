import { ApiError, createHttpClient } from '@/api';
import { overviewFixture, planFixture, uuid, workoutFixture } from '../testFixtures';
import { draftFromPlan, planBody } from '../logic/draft';
import { asBody } from '../logic/training';
import { mapSendingFailure, mapWorkoutFailure } from './failure';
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

it('sends and reads one finished workout under the ID the phone chose', async () => {
  const workout = workoutFixture('2027-01-15');
  const { fetchImpl, service } = answering(workout);
  const url = `https://api.test/api/v1/workout/workouts/${uuid(9)}`;
  expect(
    await service.saveWorkout('token', uuid(9), { ...asBody(workout), timezone: zone }),
  ).toEqual(workout);
  expect(urlOf(fetchImpl)).toBe(url);
  fetchImpl.mockClear();
  await service.workout('token', uuid(9));
  expect(urlOf(fetchImpl)).toBe(url);
  // An answer that is not a workout never counts as saved.
  await expect(answering({}).service.workout('token', uuid(9))).rejects.toMatchObject({
    category: 'invalidResponse',
  });
});

it('prepares one day, and never takes a broken answer as saved', async () => {
  const setup = {
    plan_session_id: uuid(12),
    start_time: '18:00',
    exercises: [
      {
        exercise_key: 'biceps_curl',
        exercise_name: 'Biceps curl',
        measure: 'load_reps' as const,
        area: 'arms' as const,
        change: 'added' as const,
        set_count: 3,
        target_amount: 8,
        load_grams: null,
        set_amounts: [12, 10, 8],
      },
    ],
  };
  const day = { ...setup, local_date: '2027-01-18', set_at: '2027-01-18T13:00:00Z' };
  const { fetchImpl, service } = answering(overviewFixture({ day_setups: [day] }));
  const answer = await service.saveDaySetup('token', zone, '2027-01-18', setup);
  expect(answer.day_setups).toEqual([day]);
  const [url, init] = (fetchImpl.mock.calls as unknown as [string, RequestInit][])[0]!;
  expect(url).toBe('https://api.test/api/v1/workout/days/2027-01-18/setup');
  expect([init.method, JSON.parse(String(init.body))]).toEqual([
    'PUT',
    { timezone: zone, ...setup },
  ]);
  const broken = answering({ ...overviewFixture(), day_setups: [{ ...day, start_time: '6 PM' }] });
  await expect(
    broken.service.saveDaySetup('token', zone, '2027-01-18', setup),
  ).rejects.toMatchObject({ category: 'invalidResponse' });
});

it('days, rest days, own numbers and history use the agreed addresses', async () => {
  const { fetchImpl, service } = answering(overviewFixture());
  const call = () => {
    const [url, init] = (fetchImpl.mock.calls as unknown as [string, RequestInit][]).at(-1)!;
    return [init.method, url.replace('https://api.test/api/v1/workout', ''), init.body ?? null];
  };
  const changes = [{ local_date: '2027-01-22', choice: 'moved' as const }];
  await service.changeDays('token', zone, changes);
  expect(call()).toEqual(['PATCH', '/days', JSON.stringify({ timezone: zone, changes })]);
  const rest = { local_date: '2027-01-23', feeling: 'fresh' as const, note: null };
  await service.saveRestNote('token', zone, rest);
  expect(call()).toEqual([
    'PUT',
    '/days/2027-01-23/rest-note',
    JSON.stringify({ timezone: zone, feeling: 'fresh', note: null }),
  ]);
  const values = { target_amount: 8, load_grams: 45_000 };
  await service.saveNextTarget('token', zone, 'bench_press', values);
  expect(call()).toEqual([
    'PUT',
    '/next-targets/bench_press',
    JSON.stringify({ timezone: zone, ...values }),
  ]);
  await service.deleteNextTarget('token', zone, 'bench_press');
  expect(call()).toEqual(['DELETE', '/next-targets/bench_press?timezone=America%2FNew_York', null]);
  await expect(service.deleteNextTarget('token', zone, '../plan')).rejects.toMatchObject({
    category: 'configuration',
  });

  const page = { items: [workoutFixture('2027-01-15')], next_cursor: 'abc', has_more: true };
  const older = answering(page);
  expect(await older.service.history('token', 'x=1')).toEqual(page);
  expect(urlOf(older.fetchImpl)).toBe(
    'https://api.test/api/v1/workout/workouts?limit=50&cursor=x%3D1',
  );
  await expect(service.history('token')).rejects.toMatchObject({ category: 'invalidResponse' });
});

it('a finished workout only waits for a signal, everything else is said', () => {
  expect(mapSendingFailure(new ApiError('network', 'x')).waits).toBe(true);
  expect(mapSendingFailure(new ApiError('timeout', 'x')).waits).toBe(true);
  const full = new ApiError('http', 'x', { status: 409, code: 'workout_day_full' });
  expect(mapSendingFailure(full)).toMatchObject({ waits: false });
  const invalid = new ApiError('http', 'x', { status: 422, code: 'request_validation_failed' });
  expect(mapSendingFailure(invalid).message).toMatch(/still on this phone/);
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
