import { createHttpClient } from '@/api/client';
import { ApiError } from '@/api';
import { overviewFixture, programFixture, programId, weekFixture } from '../testFixtures';
import { mapProgramsFailure } from './failure';
import { createProgramsService } from './service';

const ZONE = 'America/New_York';
function setup(status: number, body?: unknown) {
  const fetchImpl = jest.fn().mockResolvedValue({
    status,
    headers: new Headers({
      'content-type': 'application/json',
      ...(status === 204 ? { 'content-length': '0' } : {}),
    }),
    json: async () => body,
  });
  const service = createProgramsService(
    createHttpClient({ baseUrl: 'http://pos.test', fetchImpl: fetchImpl as never }),
  );
  const sent = () => {
    const [url, init] = fetchImpl.mock.calls[0]!;
    return {
      url,
      method: init.method,
      body: init.body && JSON.parse(init.body),
      headers: init.headers,
    };
  };
  return { service, sent };
}

test('every call uses its own allowed path', async () => {
  const query = '?timezone=America%2FNew_York';
  const root = 'http://pos.test/api/v1/programs';
  let { service, sent } = setup(200, overviewFixture());
  await service.overview('token', ZONE);
  expect(sent()).toMatchObject({ url: root + query, method: 'GET' });

  ({ service, sent } = setup(200, weekFixture()));
  await service.week('token', programId, 13, ZONE);
  expect(sent().url).toBe(`${root}/${programId}/weeks/13${query}`);

  ({ service, sent } = setup(201, programFixture()));
  await service.create('token', { name: 'x' } as never, 'program-key');
  expect(sent()).toMatchObject({ url: root, method: 'POST' });
  expect(sent().headers['Idempotency-Key']).toBe('program-key');

  for (const action of ['pause', 'resume', 'end'] as const) {
    ({ service, sent } = setup(200, programFixture()));
    await service.act('token', programId, action, { timezone: ZONE, expected_version: 1 });
    expect(sent()).toMatchObject({ url: `${root}/${programId}/${action}`, method: 'POST' });
  }
  ({ service, sent } = setup(200, programFixture()));
  await service.logDay('token', programId, '2027-01-18', {
    timezone: ZONE,
    is_check_in: false,
  });
  expect(sent()).toMatchObject({ url: `${root}/${programId}/days/2027-01-18`, method: 'PATCH' });

  ({ service, sent } = setup(204));
  await expect(service.remove('token', programId)).resolves.toBeUndefined();
  expect(sent()).toMatchObject({ url: `${root}/${programId}`, method: 'DELETE' });
});

test('an unexpected answer is refused without quoting it', async () => {
  const { service } = setup(200, overviewFixture({ current: { ...programFixture(), name: '' } }));
  const error = await service.overview('token', ZONE).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(String(error)).not.toContain('reset');
  await expect(service.program('token', '../account', ZONE)).rejects.toBeInstanceOf(ApiError);
});

test('errors become plain words', () => {
  const http = (code: string, status = 409) => new ApiError('http', 'x', { status, code });
  expect(mapProgramsFailure(http('programs_not_enabled', 404)).kind).toBe('off');
  expect(mapProgramsFailure(http('program_already_active')).kind).toBe('active');
  expect(mapProgramsFailure(http('program_version_conflict')).kind).toBe('conflict');
  expect(mapProgramsFailure(new ApiError('network', 'x')).kind).toBe('offline');
  expect(mapProgramsFailure(new ApiError('http', 'x', { status: 401 })).message).toMatch(/Sign in/);
  expect(mapProgramsFailure(new Error('secret')).message).not.toContain('secret');
});
