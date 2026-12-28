import { focusReminders } from './reminders';
import { MINUTE, moveOn, pause, skipBreak, start } from './timer';

const T = Date.parse('2026-12-22T15:00:00Z');
const at = (minutes: number) => T + minutes * MINUTE;
const begin = () => start(null, { what: 'My secret plan', itemId: null }, 25, 'r1', T);
const plan = (...args: Parameters<typeof focusReminders>) =>
  focusReminders(...args).map(({ entityId, trigger }) => [
    entityId,
    (Date.parse((trigger as { instant: string }).instant) - T) / 1000,
  ]);

test('the end of the round and of its break are both waiting, so a locked phone rings twice', () => {
  expect(plan(begin(), at(1), true)).toEqual([
    ['round', 25 * 60 + 1.5],
    ['break', 30 * 60 + 1.5],
  ]);
});
test('nothing waits while it is paused, over or not there', () => {
  expect(plan(pause(begin(), at(2)), at(3), true)).toEqual([]);
  expect(plan(null, T, true)).toEqual([]);
  expect(plan(skipBreak(moveOn(begin(), at(26))!, at(26)), at(26), false)).toEqual([]);
});
test('the Focus screen says it itself; any other screen gets the message', () => {
  const justEnded = moveOn(begin(), at(25))!;
  expect(plan(justEnded, at(25), true)).toEqual([['break', 30 * 60 + 1.5]]);
  expect(plan(justEnded, at(25), false)).toEqual([
    ['round', 25 * 60 + 1.5],
    ['break', 30 * 60 + 1.5],
  ]);
  const breakOver = moveOn(begin(), at(30))!;
  expect(plan(breakOver, at(30), true)).toEqual([]);
  expect(plan(breakOver, at(30), false)).toEqual([['break', 30 * 60 + 1.5]]);
});
test('no message ever says what the focus is about', () => {
  expect(JSON.stringify(focusReminders(begin(), T, false))).not.toContain('secret');
});
