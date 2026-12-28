import { ApiError } from '@/api';
import { focusFixture } from '../testFixtures';
import { MINUTE, moveOn, start } from '../logic/timer';
import { createActiveFocus } from './activeFocus';
import { focusFailure } from './failure';
import { createFocusService, requireFocus } from './service';

const T = Date.parse('2026-12-22T15:00:00Z');
function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => void map.set(key, value),
    removeItem: async (key: string) => void map.delete(key),
  };
}

test('a timer comes back after POS was closed, without the words', async () => {
  const storage = memory();
  const active = createActiveFocus(storage);
  const focus = start(
    moveOn(start(null, { what: 'My secret plan', itemId: 'i1' }, 25, 'r1', T), T + 31 * MINUTE),
    { what: 'My secret plan', itemId: 'i1' },
    15,
    'r2',
    T + 31 * MINUTE,
  );
  await active.save('a', focus);
  expect([...storage.map.values()].join()).not.toContain('secret');
  expect(await active.load('a')).toEqual({ ...focus, what: '' });
  expect(await active.load('b')).toBeNull();
  await active.save('a', null);
  expect(storage.map.size).toBe(0);
});
test.each([
  'nonsense',
  '{}',
  '{"v":2}',
  '{"v":1,"phase":"run","round":null,"breakFrom":0,"breakMs":0,"itemId":null,"done":[]}',
  '{"v":1,"phase":"end","round":null,"breakFrom":0,"breakMs":0,"itemId":null,"done":[{"id":1}]}',
  '{"v":1,"phase":"end","round":null,"breakFrom":"x","breakMs":0,"itemId":null,"done":[]}',
])('broken storage is the same as no timer: %s', async (text) => {
  const storage = memory();
  storage.map.set('@pos/focus/v1/a', text);
  expect(await createActiveFocus(storage).load('a')).toBeNull();
});
test('a phone that cannot store anything does not break the timer', async () => {
  const broken = async () => {
    throw new Error('full');
  };
  const active = createActiveFocus({ getItem: broken, setItem: broken, removeItem: broken });
  await expect(active.save('a', null)).resolves.toBeUndefined();
  await expect(active.load('a')).resolves.toBeNull();
});

test('service paths and a strict answer', async () => {
  const request = jest.fn().mockResolvedValue(focusFixture());
  const service = createFocusService(request);
  await service.get('token', 'UTC');
  expect(request.mock.calls[0][0]).toMatchObject({
    path: '/api/v1/focus',
    method: 'GET',
    query: { timezone: 'UTC' },
  });
  const body = { timezone: 'UTC' } as never;
  await service.save('token', 'id-1', body);
  expect(request.mock.calls[1][0]).toMatchObject({
    path: '/api/v1/focus/rounds/id-1',
    method: 'PUT',
    body,
  });
  expect(() => requireFocus({ ...focusFixture(), days: [] })).toThrow(ApiError);
  expect(() => requireFocus({ ...focusFixture(), contract_version: '2.0' })).toThrow(ApiError);
});
test('a problem never sounds like saved', () => {
  expect(focusFailure(new ApiError('network', 'x'))).toMatch(/^No signal/);
  expect(focusFailure(new Error('x'))).toBe('Your minutes are not saved yet.');
  expect(focusFailure(new ApiError('http', 'x', { code: 'focus_day_full' }))).toMatch(/one day/);
  expect(focusFailure(new ApiError('http', 'x', { code: 'focus_not_enabled' }))).toMatch(
    /not available/,
  );
});
