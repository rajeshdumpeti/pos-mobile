import { habitsFixture } from '../testFixtures';
import {
  addDays,
  amountLabel,
  clockLabel,
  dayAndDate,
  daysBetween,
  isoWeekday,
  planLabel,
  shiftClock,
  targetLabel,
} from './format';

test('dates never move with the phone’s timezone or daylight saving time', () => {
  expect(addDays('2027-01-02', 90)).toBe('2027-04-02');
  expect(addDays('2027-03-13', 1)).toBe('2027-03-14');
  expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2);
  expect([isoWeekday('2027-01-18'), isoWeekday('2027-01-17')]).toEqual([1, 7]);
  expect(dayAndDate('2027-01-02')).toBe('Sat, Jan 2');
});

test('clock times', () => {
  expect(['00:05', '12:00', '23:00'].map(clockLabel)).toEqual(['12:05 AM', '12:00 PM', '11:00 PM']);
  expect(shiftClock('00:10', -15)).toBe('23:55');
});

test('amounts read naturally', () => {
  expect(amountLabel(1, 'pages')).toBe('1 page');
  expect(amountLabel(10000, 'steps')).toBe('10,000 steps');
  expect(amountLabel(120, 'g')).toBe('120 g');
});

test('targets follow the week and the plan line says how they grow', () => {
  const [sleep, workout, , walk] = habitsFixture();
  expect([1, 4, 5, 13].map((week) => targetLabel(walk!, week))).toEqual([
    '20 min',
    '20 min',
    '30 min',
    '40 min',
  ]);
  expect(planLabel(walk!)).toBe('20 min, building to 40');
  expect(planLabel(sleep!)).toBe('By 11:00 PM');
  expect(planLabel(workout!)).toBe('5 days a week');
  expect(planLabel({ target_kind: 'none', targets: [], weekdays: [1, 2, 3, 4, 5, 6, 7] })).toBe(
    'Every day',
  );
});
