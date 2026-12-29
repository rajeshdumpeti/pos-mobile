import { TODAY, ZONE, entryFixture, overviewFixture, workoutFixture } from '../testFixtures';
import { bodyFor, isSeenFromBehind } from './body';
import { praiseSet, praiseWorkout } from './praise';
import { buildSchedule } from './schedule';
import { begin, setDone } from './training';

const before = workoutFixture('2027-01-15', { entries: [entryFixture([10, 10, 10])] });

test('a set gets two words, and a whole exercise is compared with last time', () => {
  const facts = overviewFixture({ recent_workouts: [before] });
  let now = begin(buildSchedule(facts, TODAY, ZONE).sessionOn(TODAY), {
    facts,
    today: TODAY,
    unit: 'kg',
    id: 'one',
    now: 1,
    zone: ZONE,
    restSeconds: 90,
    takesTurn: true,
  });
  expect(praiseSet(now)).toBeUndefined();
  now = setDone(now, 0, true, 2);
  expect(praiseSet(now)).toBe('Good set.');
  now = setDone(now, 1, true, 3);
  expect(praiseSet(now)).toBe('Strong.');
  now = setDone(now, 2, true, 4);
  expect(praiseSet(now)).toMatch(/more than last time|Every set done/);
});

test('the big moment says only what is true', () => {
  const now = workoutFixture(TODAY, { id: 'now', entries: [entryFixture([11, 11, 11])] });
  const say = (...workouts: (typeof now)[]) =>
    praiseWorkout(now, overviewFixture({ recent_workouts: [now, ...workouts] }));
  expect(say()).toBe('Your first one. Starting is the hardest part.');
  expect(say(before)).toBe('More than last time in 1 exercise. Be proud of that.');
  expect(say(workoutFixture('2027-01-15', { entries: [entryFixture([12, 12, 12])] }))).toBe(
    'You came back and did it. That is what counts.',
  );
});

test('the picture shows every part a workout trains', () => {
  expect(bodyFor(['cardio'])).toEqual({ kind: 'cardio' });
  expect(bodyFor(['other'])).toEqual({ kind: 'own' });
  expect(bodyFor(['legs', 'core', 'cardio'])).toEqual({
    kind: 'body',
    view: 'legs',
    lit: new Set(['legs']),
  });
  expect(bodyFor(['legs', 'chest'])).toMatchObject({ view: 'whole' });
  expect(bodyFor(['chest', 'back'])).toMatchObject({ view: 'upper' });
  expect(isSeenFromBehind(new Set(['back', 'arms']))).toBe(true);
  expect(isSeenFromBehind(new Set(['back', 'chest']))).toBe(false);
});
