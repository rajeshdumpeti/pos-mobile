import {
  TODAY,
  entryFixture,
  exerciseFixture,
  overviewFixture,
  workoutFixture,
} from '../testFixtures';
import type { NextTarget, PlanExercise, Workout, WorkoutEntry } from '../types';
import { nextStep } from './coach';
import { shownLoad, toGrams } from './units';

const did = (date: string, entry: WorkoutEntry) => workoutFixture(date, { entries: [entry] });
const step = (workouts: Workout[], exercise: Partial<PlanExercise> = {}, today = TODAY) =>
  nextStep(exerciseFixture(exercise), overviewFixture({ recent_workouts: workouts }), today, 'kg');

it('starts with the plan the first time, and says it is a start', () => {
  expect(step([])).toMatchObject({ amount: 12, loadGrams: 40_000, goesUp: false });
  expect(step([]).why).toMatch(/^First time, so start light/);
  expect(step([], { start_load_grams: null }).why).toBe(
    'First time. Pick a weight that feels easy.',
  );
});

it('adds weight and asks for fewer reps when every set was done', () => {
  expect(step([did('2027-01-15', entryFixture())])).toMatchObject({
    loadGrams: 42_500,
    amount: 10,
    goesUp: true,
  });
});

it('asks for 1 rep more each time with the same weight, and only at the top for more weight', () => {
  const next = (sets: number[], target: number) =>
    step([did('2027-01-15', entryFixture(sets, 42_500, { target_amount: target }))]);
  expect(next([10, 11, 10], 10)).toMatchObject({
    loadGrams: 42_500,
    amount: 11,
    goesUp: true,
    why: 'Same weight, 1 rep more than last time.',
    before: { amount: 10, loadGrams: 42_500 },
  });
  expect(next([11, 11, 11], 11)).toMatchObject({ loadGrams: 42_500, amount: 12 });
  expect(next([12, 12, 12], 12)).toMatchObject({ loadGrams: 45_000, amount: 10 });
  // More than asked: it goes on from what was really done.
  expect(next([12, 12, 13], 10)).toMatchObject({ loadGrams: 45_000, amount: 10 });
});

it('keeps a walk as it was', () => {
  const walk = { exercise_key: 'walk_steps', measure: 'steps' as const, target_amount: 6000 };
  expect(step([did('2027-01-15', entryFixture([6400], null, walk))], walk)).toMatchObject({
    amount: 6000,
    goesUp: false,
  });
});

it.each([
  ['a set below the target', entryFixture([12, 12, 9])],
  ['a set that was not done', entryFixture([12, 12, null])],
])('stays the same after %s', (_name, entry) => {
  expect(step([did('2027-01-15', entry)])).toMatchObject({
    loadGrams: 40_000,
    amount: 12,
    goesUp: false,
  });
});

it('gets a little lighter after two hard times with the same weight', () => {
  const hard = entryFixture([12, 8, 7]);
  expect(step([did('2027-01-15', hard), did('2027-01-13', hard)])).toMatchObject({
    loadGrams: 37_500,
    why: 'Two hard times, so a little lighter.',
  });
  const heavier = entryFixture([12, 8, 7], 42_500);
  expect(step([did('2027-01-15', hard), did('2027-01-13', heavier)]).loadGrams).toBe(40_000);
});

it('starts lighter after two weeks away', () => {
  expect(step([did('2027-01-04', entryFixture())])).toMatchObject({
    loadGrams: 35_000,
    goesUp: false,
  });
  expect(step([did('2027-01-05', entryFixture())]).loadGrams).toBe(42_500);
});

it('never goes below one real step', () => {
  const side = { exercise_key: 'side_raise', start_load_grams: 1000 };
  const entry = entryFixture([5, 5, 5], 1000, { exercise_key: 'side_raise' });
  expect(step([did('2027-01-04', entry)], side).loadGrams).toBe(1000);
});

it('grows reps and seconds slowly, up to a limit', () => {
  const plank = { exercise_key: 'plank', measure: 'seconds' as const, target_amount: 30 };
  const held = (amount: number) =>
    entryFixture([amount, amount, amount], null, { ...plank, target_amount: amount });
  expect(step([did('2027-01-15', held(30))], plank).amount).toBe(35);
  expect(step([did('2027-01-15', held(120))], plank)).toMatchObject({ amount: 120, goesUp: false });
  const push = { exercise_key: 'push_up', measure: 'reps' as const };
  const pushed = entryFixture([24, 24, 24], null, { ...push, target_amount: 24 });
  expect(step([did('2027-01-15', pushed)], push).amount).toBe(25);
});

it('ignores a time when nothing of the exercise was done', () => {
  const nothing = entryFixture([null, null, null]);
  expect(step([did('2027-01-15', nothing), did('2027-01-13', entryFixture())]).loadGrams).toBe(
    42_500,
  );
});

it("follows the person's own choice until they train again", () => {
  const chosen = (set_at: string): NextTarget => ({
    exercise_key: 'bench_press',
    target_amount: 8,
    load_grams: 50_000,
    set_at,
  });
  const facts = (set_at: string) =>
    overviewFixture({
      recent_workouts: [did('2027-01-15', entryFixture())],
      next_targets: [chosen(set_at)],
    });
  const read = (set_at: string) => nextStep(exerciseFixture(), facts(set_at), TODAY, 'kg');
  expect(read('2027-01-16T08:00:00Z')).toMatchObject({
    amount: 8,
    loadGrams: 50_000,
    why: 'Your choice.',
  });
  expect(read('2027-01-14T08:00:00Z').loadGrams).toBe(42_500);
});

it('keeps to real plates in pounds', () => {
  const entry = entryFixture([12, 12, 12], toGrams(95, 'lb'));
  const next = nextStep(
    exerciseFixture(),
    overviewFixture({ recent_workouts: [did('2027-01-15', entry)] }),
    TODAY,
    'lb',
  );
  expect(shownLoad(next.loadGrams!, 'lb')).toBe(100);
});
