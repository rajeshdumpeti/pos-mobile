import {
  exerciseFixture,
  overviewFixture,
  planFixture,
  uuid,
  workoutFixture,
} from '../testFixtures';
import { nextStep } from './coach';
import { findExercise, ownExercise } from './exercises';
import { buildSchedule } from './schedule';
import {
  addExercise,
  addSet,
  asBody,
  asWorkout,
  begin,
  changeRest,
  changeSet,
  counts,
  endRest,
  finish,
  goTo,
  longerRest,
  nextOpen,
  openSet,
  removeExercise,
  removeSet,
  setDone,
  skip,
  swap,
  swapChoices,
  usualRest,
  withUnsent,
  type Training,
} from './training';
import { restReminder } from './restReminder';

const T = Date.parse('2027-01-18T19:00:00Z');
const MINUTE = 60_000;
const bench = exerciseFixture();
const squat = exerciseFixture({
  exercise_key: 'squat',
  exercise_name: 'Squat',
  area: 'legs',
  set_count: 2,
  target_amount: 10,
  start_load_grams: 50_000,
});
const session = { id: uuid(11), name: 'Upper body', exercises: [bench, squat] };
const context = { facts: overviewFixture(), today: '2027-01-18', unit: 'kg' as const };
const start = (facts = overviewFixture(), exercises = session) =>
  begin(exercises, {
    ...context,
    facts,
    id: uuid(77),
    now: T,
    zone: 'America/New_York',
    restSeconds: 90,
    takesTurn: true,
  });
/** Does the next open set again and again. */
const doSets = (training: Training, times: number, at = T + MINUTE) => {
  let now = training;
  for (let i = 0; i < times; i += 1) {
    if (openSet(now.exercises[now.at]!) < 0) now = goTo(now, nextOpen(now));
    now = setDone(now, openSet(now.exercises[now.at]!), true, at + i * MINUTE);
  }
  return now;
};

test('the numbers are filled in, from the plan and from last time', () => {
  const first = start();
  expect(first.exercises[0]).toMatchObject({ target: 12, targetLoad: 40_000, last: [] });
  expect(first.exercises[0]!.sets).toHaveLength(3);
  const again = start(overviewFixture({ recent_workouts: [workoutFixture('2027-01-15')] }));
  expect(again.exercises[0]).toMatchObject({ target: 10, targetLoad: 42_500, goal: 12 });
  expect(again.exercises[0]!.last).toHaveLength(3);
  expect(counts(first)).toEqual({ done: 0, all: 5, left: 5 });
});

test('a new weight goes on to the next sets, but not over one the person set', () => {
  let now = start();
  now = changeSet(now, 2, { amount: 12, loadGrams: 30_000, distanceMeters: null });
  now = changeSet(now, 0, { amount: 11, loadGrams: 45_000, distanceMeters: null });
  expect(now.exercises[0]!.sets.map((set) => [set.loadGrams, set.amount])).toEqual([
    [45_000, 11],
    [45_000, 12],
    [30_000, 12],
  ]);
  // Fewer reps say nothing about the next set.
  now = changeSet(now, 0, { amount: 8, loadGrams: 45_000, distanceMeters: null });
  expect(now.exercises[0]!.sets[1]!.amount).toBe(12);
});

test('the rest starts with a set, can be longer, off or over, and never after the last one', () => {
  let now = setDone(start(), 0, true, T);
  expect(now.restUntil).toBe(T + 90_000);
  expect(longerRest(now, T).restUntil).toBe(T + 120_000);
  // Already over: 30 seconds from now, not from then.
  expect(longerRest(now, T + 5 * MINUTE).restUntil).toBe(T + 5 * MINUTE + 30_000);
  expect(changeRest(now, 180, T + 10_000).restUntil).toBe(T + 180_000);
  expect(changeRest(now, 0, T + 10_000).restUntil).toBeNull();
  expect(endRest(now).restUntil).toBeNull();
  expect(setDone(now, 0, false, T).restUntil).toBeNull();
  now = doSets(start(), 5);
  expect(now.restUntil).toBeNull();
  expect(setDone(changeRest(start(), 0, T), 0, true, T).restUntil).toBeNull();
  expect([usualRest('get_stronger'), usualRest(null)]).toEqual([120, 90]);
});

test('no rest after minutes on a bike', () => {
  const now = addExercise(
    start(overviewFixture(), { ...session, exercises: [bench] }),
    findExercise('exercise_bike')!,
    context,
  );
  expect(setDone(goTo(now, 1), 0, true, T).restUntil).toBeNull();
});

test('skipping goes on with the next one, and a set brings it back', () => {
  const now = skip(start());
  expect(now.at).toBe(1);
  expect(counts(now)).toEqual({ done: 0, all: 2, left: 2 });
  expect(finish(setDone(now, 0, true, T), T).entries[0]).toMatchObject({ is_skipped: true });
  const back = setDone(goTo(now, 0), 0, true, T);
  expect(back.exercises[0]!.skipped).toBe(false);
});

test('sets can be added and removed, never to nothing', () => {
  let now = addSet(start());
  expect(now.exercises[0]!.sets).toHaveLength(4);
  for (let i = 0; i < 30; i += 1) now = addSet(now);
  expect(now.exercises[0]!.sets).toHaveLength(20);
  for (let i = 0; i < 30; i += 1) now = removeSet(now, 0);
  expect(now.exercises[0]!.sets).toHaveLength(1);
});

describe('swap', () => {
  const press = findExercise('dumbbell_press')!;
  test('offers the same area, never something that is already here', () => {
    const own = { ...ownExercise('Cable fly', 'x'), area: 'chest' as const };
    const keys = swapChoices(start(), [own]).map((item) => item.key);
    expect(keys).toEqual(['machine_chest_press', 'dumbbell_press', 'own_x', 'push_up']);
  });
  test('before the first set it takes the place, and says what it replaces', () => {
    const now = swap(start(), press, context);
    expect(now.exercises).toHaveLength(2);
    expect(now.exercises[0]).toMatchObject({
      key: 'dumbbell_press',
      goal: 12,
      plannedSets: 3,
      replaces: { key: 'bench_press', name: 'Bench press' },
    });
    // Swapped again: the plan's own exercise is still the one that was replaced.
    const twice = swap(now, findExercise('push_up')!, context);
    expect(twice.exercises[0]!.replaces!.key).toBe('bench_press');
  });
  test('after some sets both stay, and the new one gets the sets that are left', () => {
    const now = swap(doSets(start(), 2), press, context);
    expect(now.at).toBe(1);
    expect(now.exercises.map((item) => [item.key, item.sets.length])).toEqual([
      ['bench_press', 2],
      ['dumbbell_press', 1],
      ['squat', 2],
    ]);
    // Two of three sets: the coach must not read that as "all done".
    const entry = finish(now, T + 9 * MINUTE).entries[0]!;
    expect([entry.planned_set_count, entry.sets.length]).toEqual([3, 2]);
  });
});

test('an exercise can be added once, and taken out again while nothing is done', () => {
  const plank = findExercise('plank')!;
  let now = addExercise(start(), plank, context);
  expect(addExercise(now, plank, context)).toBe(now);
  expect(now.exercises[2]).toMatchObject({ plannedSets: 0, target: 30, targetLoad: null });
  expect(removeExercise(goTo(now, 2), 'plank')).toMatchObject({ at: 1 });
  now = setDone(goTo(now, 2), 0, true, T);
  expect(removeExercise(now, 'plank')).toBe(now);
});

describe('finishing', () => {
  test('planned and done stay apart, and "not done" is never zero', () => {
    const body = finish(doSets(start(), 2), T + 40 * MINUTE);
    expect(body).toMatchObject({
      name: 'Upper body',
      local_date: '2027-01-18',
      started_at: '2027-01-18T19:00:00.000Z',
      finished_at: '2027-01-18T19:40:00.000Z',
      plan_session_id: uuid(11),
      takes_plan_turn: true,
    });
    expect(body.entries[0]!.sets).toEqual([
      { amount: 12, load_grams: 40_000, distance_meters: null },
      { amount: 12, load_grams: 40_000, distance_meters: null },
      { amount: null, load_grams: null, distance_meters: null },
    ]);
  });
  test('forgotten until the next morning: it ended with the last set', () => {
    const body = finish(doSets(start(), 1), T + 14 * 60 * MINUTE);
    expect(body.finished_at).toBe('2027-01-18T19:01:00.000Z');
    // A phone clock that was turned back never makes a workout end before it began.
    expect(finish(doSets(start(), 1), T - MINUTE).finished_at).toBe(body.started_at);
  });
  test('a workout after midnight belongs to the evening it began', () => {
    const late = begin(session, {
      ...context,
      id: uuid(78),
      now: Date.parse('2027-01-19T04:50:00Z'),
      zone: 'America/New_York',
      restSeconds: 90,
      takesTurn: true,
    });
    expect(late.localDate).toBe('2027-01-18');
  });
});

test('without a signal the plan and the coach already know the workout', () => {
  const overview = overviewFixture();
  const waiting = {
    id: uuid(77),
    body: finish(doSets(start(overview, { ...session, exercises: [bench] }), 3), T + 30 * MINUTE),
  };
  const merged = withUnsent(overview, [waiting]);
  const schedule = buildSchedule(merged, '2027-01-18', 'America/New_York');
  expect(schedule.stateOf('2027-01-18')).toBe('done');
  expect(schedule.sessionOn('2027-01-18')).toBeUndefined();
  expect(schedule.turn?.name).toBe('Legs');
  expect(nextStep(bench, merged, '2027-01-20', 'kg')).toMatchObject({ loadGrams: 42_500 });
  // Once the server has it too, it is there only once.
  const both = withUnsent({ ...overview, recent_workouts: [asWorkout(waiting, overview.plan)] }, [
    waiting,
  ]);
  expect(both.recent_workouts).toHaveLength(1);
  expect(asBody(both.recent_workouts[0]!)).toEqual(waiting.body);
  // A session that is gone from the plan does not move the turn, like on the server.
  expect(asWorkout(waiting, planFixture({ sessions: [] }))).toMatchObject({
    takes_plan_turn: false,
    plan_session_id: null,
  });
});

test('the message after the rest never says what someone trains', () => {
  const [message] = restReminder(T + 90_000, T, true);
  expect(message).toMatchObject({ target: { screen: 'training' }, title: 'Rest is over' });
  expect(message!.trigger).toEqual({ kind: 'at', instant: '2027-01-18T19:01:31.500Z' });
  expect(restReminder(null, T, false)).toEqual([]);
  // The open gym screen says it itself.
  expect(restReminder(T, T, true)).toEqual([]);
  expect(restReminder(T, T, false)).toHaveLength(1);
  expect(restReminder(T, T + 2_000, false)).toEqual([]);
});
