import { focusReminders } from './reminders';
import { MINUTE, finish, moveOn, pause, skipBreak, start, takeBreak } from './timer';

const T = Date.parse('2026-12-22T15:00:00Z');
const at = (minutes: number) => T + minutes * MINUTE;
const begin = () => start(null, { what: 'My secret plan', itemId: null }, 25, 'r1', T);
const plan = (...args: Parameters<typeof focusReminders>) =>
  focusReminders(...args).map(({ entityId, trigger }) => [
    entityId,
    (Date.parse((trigger as { instant: string }).instant) - T) / 1000,
  ]);

const up = () => moveOn(begin(), at(25))!;

test('the phone says that the time is up, and once more two minutes later', () => {
  expect(plan(begin(), at(1), true)).toEqual([
    ['round', 25 * 60],
    ['nudge', 27 * 60],
  ]);
});
test('nothing waits while it is paused, over or not there', () => {
  expect(plan(pause(begin(), at(2)), at(3), true)).toEqual([]);
  expect(plan(null, T, true)).toEqual([]);
  expect(plan(skipBreak(takeBreak(up(), at(25)), at(26)), at(26), false)).toEqual([]);
  expect(plan(finish(up()), at(25), false)).toEqual([]);
});
test('any choice takes the second message back, and only a chosen break has an end', () => {
  expect(plan(up(), at(26), true)).toEqual([['nudge', 27 * 60]]);
  expect(plan(up(), at(28), false)).toEqual([]);
  expect(plan(takeBreak(up(), at(26)), at(26), true)).toEqual([['break', 31 * 60]]);
});
test('what ended this very second is still said on any other page', () => {
  expect(plan(up(), at(25), true)).toEqual([['nudge', 27 * 60]]);
  expect(plan(up(), at(25), false)).toEqual([
    ['round', 25 * 60 + 1.5],
    ['nudge', 27 * 60],
  ]);
});
test('without sound the message still comes', () => {
  expect(focusReminders(begin(), T, false).some((one) => one.silent)).toBe(false);
  expect(focusReminders(begin(), T, false, false).every((one) => one.silent)).toBe(true);
});
test('no message ever says what the focus is about', () => {
  expect(JSON.stringify(focusReminders(begin(), T, false))).not.toContain('secret');
});
