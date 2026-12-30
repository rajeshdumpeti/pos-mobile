import { createHttpClient } from '@/api';
import { createPlanningService } from './service';
import { itemFixture, todayFixture, itemId } from './testFixtures';
import { ZONE, boardFixture, task } from './board/testFixtures';
import { contractMetadata } from '@/api/contract/contractMetadata';
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'x-request-id': 'safe-response' },
  });
test('all five operations use reviewed authenticated transport and exact versions', async () => {
  const fetcher = jest
    .fn()
    .mockResolvedValueOnce(response(todayFixture()))
    .mockResolvedValueOnce(response(itemFixture(), 201))
    .mockImplementation(async () => response(itemFixture()));
  const service = createPlanningService(
    createHttpClient({ baseUrl: 'https://api.example.test', fetchImpl: fetcher }),
  );
  const body = {
    title: 'Test',
    scheduled_for_date: '2026-10-02',
    timezone: 'America/New_York',
    is_priority: false,
  };
  await service.today('access', 'America/New_York');
  await service.create('access', body, 'plan-test');
  await service.get('access', itemId);
  await service.update('access', itemId, { expected_version: 1, title: 'Updated' });
  await service.complete('access', itemId, 2);
  expect(fetcher.mock.calls[0]?.[0]).toBe(
    'https://api.example.test/api/v1/today?timezone=America%2FNew_York',
  );
  expect(fetcher.mock.calls[1]?.[1].headers).toMatchObject({
    Authorization: 'Bearer access',
    'Idempotency-Key': 'plan-test',
  });
  expect(JSON.parse(fetcher.mock.calls[4]?.[1].body)).toEqual({ expected_version: 2 });
  expect(contractMetadata.backendCommit).toBe('d541a9e69e9f56dc30e9bf1a67c38da29b833180');
  expect(contractMetadata.todayContractVersion).toBe('1.0');
});
test('successful but invalid body never reaches presentation state', async () => {
  const fetcher = jest
    .fn()
    .mockResolvedValue(response({ ...todayFixture(), score: { percentage: 84 } }));
  const service = createPlanningService(
    createHttpClient({ baseUrl: 'https://api.example.test', fetchImpl: fetcher }),
  );
  await expect(service.today('access', 'UTC')).rejects.toMatchObject({
    category: 'invalidResponse',
  });
});

test('the board, undo and delete use their own reviewed requests', async () => {
  const board = boardFixture([task('One')]);
  const item = task('One', { version: 3 });
  const fetcher = jest
    .fn()
    .mockResolvedValueOnce(response(board))
    .mockResolvedValueOnce(response(item))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  const service = createPlanningService(
    createHttpClient({ baseUrl: 'https://api.example.test', fetchImpl: fetcher }),
  );
  expect(await service.board('access', ZONE)).toEqual(board);
  await service.reopen('access', item.id, { expected_version: 2, is_priority: true });
  await service.remove('access', item);
  const call = (index: number) => fetcher.mock.calls[index]!;
  expect(call(0)[0]).toBe(
    'https://api.example.test/api/v1/today/board?timezone=America%2FNew_York',
  );
  expect(call(1)[0]).toBe(`https://api.example.test/api/v1/plan/items/${item.id}/reopen`);
  expect(JSON.parse(call(1)[1].body)).toEqual({ expected_version: 2, is_priority: true });
  expect(call(2)[0]).toBe(
    `https://api.example.test/api/v1/plan/items/${item.id}?expected_version=3`,
  );
  expect(call(2)[1]).toMatchObject({ method: 'DELETE', body: undefined });
});
test('a delete is only sent with a real version, and only for one item', async () => {
  const fetcher = jest.fn();
  const request = createHttpClient({ baseUrl: 'https://api.example.test', fetchImpl: fetcher });
  const path = `/api/v1/plan/items/${itemId}`;
  const send = (path: string, query: object, method: 'DELETE' | 'GET' = 'DELETE') =>
    request({ path, method, query, credential: 'access', expectedStatuses: [204] });
  await expect(send(path, { expected_version: 0 })).rejects.toThrow();
  await expect(send(path, { expected_version: 1, timezone: 'UTC' })).rejects.toThrow();
  await expect(send(path, { expected_version: 1 }, 'GET')).rejects.toThrow();
  await expect(send('/api/v1/plan/items', { expected_version: 1 })).rejects.toThrow();
  await expect(send('/api/v1/today/board', { timezone: 'UTC' })).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});
