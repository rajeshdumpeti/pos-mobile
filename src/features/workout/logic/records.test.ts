import { entryFixture, overviewFixture, planFixture, uuid, workoutFixture } from '../testFixtures';
import { nextStep, pastTimes } from './coach';
import { bestSet, canCorrect, doneCount, knownAs, withSet } from './records';
import { asBody, withUnsent } from './training';
import { didWords, setsLine } from './words';

const set = (amount: number | null, load_grams: number | null = null, distance = null) => ({
  amount,
  load_grams,
  distance_meters: distance as number | null,
});

test('sets read as they were done, also with different weights', () => {
  expect(setsLine([set(12, 40_000), set(12, 40_000)], 'load_reps', 'kg')).toBe('40 kg × 12, 12');
  expect(setsLine([set(12, 40_000), set(8, 45_000)], 'load_reps', 'kg')).toBe(
    '40 kg × 12, 45 kg × 8',
  );
  expect(setsLine([set(30), set(null)], 'seconds', 'kg')).toBe('30 sec');
  expect(setsLine([{ ...set(20), distance_meters: 6200 }], 'minutes', 'kg')).toBe('20 min, 6.2 km');
  expect(setsLine([set(null)], 'reps', 'kg')).toBe('Not done');
});

test('equal sets are counted next to the plan, and extra ones are named', () => {
  const ten = Array.from({ length: 7 }, () => 10);
  expect(didWords(entryFixture(ten, 40_000, { planned_set_count: 4 }), 'kg')).toEqual({
    did: '7 × 10 reps\n40 kg',
    extra: '3 extra',
  });
  expect(didWords(entryFixture([12, 12, 9]), 'kg')).toEqual({ did: '40 kg × 12, 12, 9' });
  expect(didWords(entryFixture([12, null, null]), 'kg')).toEqual({ did: '40 kg × 12' });
  expect(didWords(entryFixture([null, null, null]), 'kg')).toEqual({ did: 'Not done' });
});

test('the best set is the heaviest, then the one with more reps, and needs two times', () => {
  const times = [
    { entry: entryFixture([12, 12, null], 40_000) },
    { entry: entryFixture([8, 9, 7], 45_000) },
  ];
  expect(bestSet(times)).toMatchObject({ amount: 9, load_grams: 45_000 });
  expect(bestSet(times.slice(0, 1))).toBeUndefined();
  const planks = { entry: entryFixture([30], null, { measure: 'seconds' }) };
  expect(bestSet([planks, planks])).toBeUndefined();
});

test('an exercise is known from the plan first, then from the history', () => {
  const old = entryFixture([10], 20_000, { exercise_key: 'own_1', exercise_name: 'Cable fly' });
  const overview = overviewFixture({
    recent_workouts: [workoutFixture('2027-01-15', { entries: [old] })],
  });
  expect(knownAs('bench_press', overview)?.start_load_grams).toBe(40_000);
  expect(knownAs('own_1', overview)).toMatchObject({ exercise_name: 'Cable fly' });
  expect(knownAs('nothing', overview)).toBeUndefined();
});

describe('a correction', () => {
  const workout = workoutFixture('2027-01-15');
  it('changes one set, keeps the plan next to it, and the coach follows', () => {
    const next = withSet(workout, 0, 2, { amount: 6, loadGrams: 40_000, distanceMeters: null });
    expect(next.entries[0]!.sets.map((item) => item.amount)).toEqual([12, 12, 6]);
    expect(next.entries[0]!.target_amount).toBe(12);
    const facts = (one: typeof workout) => overviewFixture({ recent_workouts: [one] });
    const bench = planFixture().sessions[0]!.exercises[0]!;
    expect(nextStep(bench, facts(workout), '2027-01-18', 'kg').goesUp).toBe(true);
    expect(nextStep(bench, facts(next), '2027-01-18', 'kg').goesUp).toBe(false);
  });
  it('can take a set away, and bring a skipped exercise back', () => {
    const cleared = withSet(workout, 0, 0, null);
    expect(cleared.entries[0]!.sets[0]).toEqual(set(null));
    expect(doneCount(cleared)).toEqual({ done: 2, all: 3 });
    const skipped = workoutFixture('2027-01-15', {
      entries: [entryFixture([null, null], 40_000, { is_skipped: true })],
    });
    const back = withSet(skipped, 0, 0, { amount: 5, loadGrams: null, distanceMeters: null });
    expect(back.entries[0]!.is_skipped).toBe(false);
    expect(pastTimes(overviewFixture({ recent_workouts: [back] }), 'bench_press')).toHaveLength(1);
  });
  it('is possible for one year, like on the server', () => {
    expect(canCorrect(workout, '2028-01-15')).toBe(true);
    expect(canCorrect(workout, '2028-01-16')).toBe(false);
  });
  it('never moves the turn, even when its session is gone from the plan', () => {
    const gone = workoutFixture('2027-01-15', { plan_session_id: null, plan_session_position: 1 });
    // The server refuses a turn without a session, and keeps the one it has.
    expect(asBody(gone).takes_plan_turn).toBe(false);
    const waiting = { id: gone.id, version: 1, body: { ...asBody(gone), note: 'New' } };
    const [shown] = withUnsent(overviewFixture({ recent_workouts: [gone] }), [
      waiting,
    ]).recent_workouts;
    expect(shown).toMatchObject({
      note: 'New',
      takes_plan_turn: true,
      plan_session_position: 1,
      version: 1,
    });
  });
  it('of a workout of the plan keeps its session', () => {
    expect(asBody(workout)).toMatchObject({ takes_plan_turn: true, plan_session_id: uuid(11) });
  });
});
