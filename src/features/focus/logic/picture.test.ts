import { hillPath, skyFor, starSpots } from '../components/sky/geometry';
import { focusPicture, morningPicture, pickPicture } from './picture';
import { MINUTE, finish, moveOn, start } from './timer';

const T = Date.parse('2026-12-22T15:00:00Z');
const at = (minutes: number) => T + minutes * MINUTE;
const begin = () => start(null, { what: '', itemId: null }, 10, 'r1', T);
const long = (lengths: number[]) => lengths.filter((length) => length > 0).length;

test('one ray is one minute', () => {
  expect(long(pickPicture(25, null, T).lengths)).toBe(25);
  const half = focusPicture(begin(), at(5));
  expect(half).toMatchObject({ night: 0.5, stars: 5 });
  expect(half.lengths).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1, 1]);
  expect(focusPicture(begin(), at(5.5)).lengths[5]).toBe(0.5);
});
test('the break is a sunrise', () => {
  const resting = moveOn(begin(), at(10))!;
  expect(focusPicture(resting, at(10))).toMatchObject({ night: 1, stars: 10 });
  const later = focusPicture(resting, at(11));
  expect([later.night, long(later.lengths)]).toEqual([0.5, 12]);
  expect(focusPicture(finish(resting), at(11))).toMatchObject({ night: 1, stars: 10 });
  expect(morningPicture(10)).toMatchObject({ night: 0, stars: 10 });
});
test('every minute has its own place, away from the sun', () => {
  expect(starSpots.length).toBeGreaterThanOrEqual(120);
  expect(new Set(starSpots.map(({ x, y }) => `${x},${y}`)).size).toBe(starSpots.length);
  for (const { x, y } of starSpots)
    expect(Math.hypot((x - 0.5) * 390, (y - 0.355) * 796)).toBeGreaterThan(124);
});
test('the sky fits small and large phones', () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
  ] as const) {
    const sky = skyFor(width, height);
    expect(sky.x + sky.inner + sky.ray).toBeLessThan(width);
    expect(sky.y - sky.inner - sky.ray).toBeGreaterThan(0);
    expect(sky.y + sky.inner + sky.ray).toBeLessThan(sky.hills[2]);
    expect(hillPath(sky, 0)).not.toContain('NaN');
  }
});
