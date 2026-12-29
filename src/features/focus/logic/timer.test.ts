import {
  MINUTE,
  breakFor,
  breakLeftMs,
  clock,
  endsAt,
  extend,
  finish,
  focusedMs,
  leftMs,
  moveOn,
  nextChange,
  pause,
  resume,
  skipBreak,
  start,
  stop,
  takeBreak,
  totalMinutes,
  type Focus,
} from './timer';
import { focusLine, keptLine, minutesSoFar } from './words';
import { randomId } from '@/lib/ids/randomId';

const T = Date.parse('2026-12-22T15:00:00Z');
const at = (minutes: number) => T + minutes * MINUTE;
const about = { what: 'Send the report', itemId: null };
const begin = (minutes = 25) => start(null, about, minutes, 'r1', T);

/** Twenty-five minutes, and a break that began at once. */
const rested = () => takeBreak(moveOn(begin(), at(25))!, at(25));

test('time counts by the clock, not by ticks', () => {
  const focus = begin();
  expect(focusedMs(focus.round!, at(10))).toBe(10 * MINUTE);
  expect(leftMs(focus.round!, at(10))).toBe(15 * MINUTE);
  expect(moveOn(focus, at(24.9))).toBe(focus);
  expect(nextChange(focus)).toBe(at(25));
  expect(moveOn(null, T)).toBeNull();
});

test('a pause does not count, and a second tap on the same button changes nothing', () => {
  let focus = pause(begin(), at(5));
  expect(pause(focus, at(6))).toEqual(focus);
  expect(focusedMs(focus.round!, at(60))).toBe(5 * MINUTE);
  expect(nextChange(focus)).toBeUndefined();
  expect(moveOn(focus, at(60))).toBe(focus);
  focus = resume(focus, at(60));
  expect(resume(focus, at(61))).toEqual(focus);
  expect(focusedMs(focus.round!, at(65))).toBe(10 * MINUTE);
  expect(endsAt(focus.round!)).toBe(at(80));
});

test('five minutes more, up to four hours', () => {
  let focus = extend(begin());
  expect(leftMs(focus.round!, at(10))).toBe(20 * MINUTE);
  for (let i = 0; i < 60; i += 1) focus = extend(focus);
  expect(focus.round!.minutes).toBe(240);
});

test('a round ends when it ended, also when POS wakes up later, and then it waits', () => {
  const up = moveOn(begin(), at(27))!;
  expect(up).toMatchObject({ phase: 'up', round: null, breakFrom: at(25), breakMs: 0 });
  expect(up.done).toEqual([
    {
      id: 'r1',
      startedAt: T,
      endedAt: at(25),
      focusedMs: 25 * MINUTE,
      minutes: 25,
      saved: false,
    },
  ]);
  // Nothing starts by itself: not the break, and not another round.
  expect(nextChange(up)).toBeUndefined();
  expect(moveOn(up, at(100))).toBe(up);
});

test('the break begins with the tap and has its full length', () => {
  const rest = takeBreak(moveOn(begin(), at(27))!, at(40));
  expect(rest).toMatchObject({ phase: 'break', breakFrom: at(40), breakMs: 5 * MINUTE });
  expect(takeBreak(rest, at(41))).toBe(rest);
  expect(breakLeftMs(rest, at(42))).toBe(3 * MINUTE);
  expect(nextChange(rest)).toBe(at(45));
  expect(moveOn(rest, at(45))).toMatchObject({ phase: 'again' });
});

test.each([
  [5, 2],
  [19, 2],
  [20, 5],
  [49, 5],
  [50, 10],
  [89, 10],
  [90, 15],
  [240, 15],
])('%i minutes earn a break of %i', (minutes, rest) => {
  expect(breakFor(minutes)).toBe(rest * MINUTE);
});

test('another round never starts by itself and keeps the minutes of the first', () => {
  const again = skipBreak(rested(), at(26));
  expect(again.phase).toBe('again');
  expect(moveOn(again, at(90))).toBe(again);
  const second = start(again, about, 15, 'r2', at(40));
  expect(second.done).toHaveLength(1);
  expect(totalMinutes(second, at(47))).toBe(32);
  expect(finish(again)).toMatchObject({ phase: 'end', round: null });
});

test('the question ends after two hours, but never while minutes are not saved', () => {
  const again = moveOn(rested(), at(31))!;
  expect(moveOn(again, at(600))).toBe(again);
  const saved: Focus = { ...again, done: again.done.map((one) => ({ ...one, saved: true })) };
  expect(moveOn(saved, at(60))).toBe(saved);
  expect(moveOn(saved, at(151))).toBeNull();
});

test('stopping early keeps or drops the minutes', () => {
  expect(stop(begin(), true, at(7))).toMatchObject({
    phase: 'end',
    done: [{ focusedMs: 7 * MINUTE, minutes: 25 }],
  });
  expect(stop(begin(), false, at(7))).toBeNull();
  // Less than a minute is nothing.
  expect(stop(begin(), true, at(0.5))).toBeNull();
  // The time after a pause does not count as part of the round.
  expect(stop(pause(begin(), at(3)), true, at(50))).toMatchObject({
    done: [{ endedAt: at(3), focusedMs: 3 * MINUTE }],
  });
  // The first round stays when the second is dropped.
  const second = start(moveOn(begin(), at(31)), about, 15, 'r2', at(31));
  expect(stop(second, false, at(35))).toMatchObject({ phase: 'end', done: [{ id: 'r1' }] });
});

test('a forgotten pause ends after twelve hours and keeps what was done', () => {
  const paused = pause(begin(), at(9));
  expect(moveOn(paused, at(9 + 12 * 60))).toBe(paused);
  expect(moveOn(paused, at(10 + 12 * 60))).toMatchObject({
    phase: 'end',
    done: [{ focusedMs: 9 * MINUTE }],
  });
});

test('a phone clock that was turned back never makes negative time', () => {
  const focus = begin();
  expect(focusedMs(focus.round!, at(-60))).toBe(0);
  expect(leftMs(focus.round!, at(-60))).toBe(25 * MINUTE);
  expect(breakLeftMs(rested(), at(-60))).toBe(5 * MINUTE);
});

test('words', () => {
  expect([clock(0), clock(-5), clock(59_001), clock(25 * MINUTE), clock(120 * MINUTE)]).toEqual([
    '0:00',
    '0:00',
    '1:00',
    '25:00',
    '2:00:00',
  ]);
  const focus = begin();
  expect(focusLine(focus, at(12.5))).toBe('Send the report · 13 min left');
  expect(focusLine(pause(focus, at(12.5)), at(20))).toBe('Send the report · Paused, 13 min left');
  expect(focusLine({ ...focus, what: '' }, at(24.99))).toBe('1 min left');
  expect(focusLine(moveOn(focus, at(26))!, at(26))).toBe('Time is up. What next?');
  const inBreak = rested();
  expect(focusLine(inBreak, at(26))).toBe('Your break is on');
  expect(focusLine(skipBreak(inBreak, at(26)), at(26))).toBe('Ready for another round?');
  expect(focusLine(finish(inBreak), at(26))).toBe('25 minutes, not saved yet');
  expect(minutesSoFar(focus, at(7.9))).toBe(7);
  expect(minutesSoFar(null, T)).toBe(0);
  expect(keptLine(1, '')).toBe('1 minute of focus is saved.');
  expect(keptLine(25, 'Guitar')).toBe('25 minutes of focus are saved for Guitar.');
});

test('round ids are random UUIDs of version 4', () => {
  const ids = Array.from({ length: 50 }, () => randomId());
  expect(new Set(ids).size).toBe(50);
  for (const id of ids)
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(randomId(() => 0.999)).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
});
