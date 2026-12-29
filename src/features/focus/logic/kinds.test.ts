import { kindOf, kinds, runLine } from './kinds';
import { LONGEST_MINUTES } from './timer';

test('five names, and every length has one of them', () => {
  expect(kinds.map(({ name, minutes }) => [name, minutes])).toEqual([
    ['Just start', 5],
    ['One thing', 25],
    ['Settle in', 35],
    ['Go deep', 55],
    ['Big push', 120],
  ]);
  for (const kind of kinds) expect(kindOf(kind.minutes)).toBe(kind);
  expect(kindOf(1).name).toBe('Just start');
  expect(kindOf(52).name).toBe('Go deep');
  expect(kindOf(60).name).toBe('Go deep');
  expect(kindOf(90).name).toBe('Big push');
  expect(kinds.at(-1)!.upTo).toBe(LONGEST_MINUTES);
});

test('the line changes three times on the way', () => {
  const lines = Array.from({ length: 100 }, (_, index) => runLine('First.', index / 100));
  expect([...new Set(lines)]).toEqual([
    'First.',
    'You are in it. Stay with it.',
    'More than half is done.',
    'Almost there. Bring it home.',
  ]);
});
