import { entryFixture as food, TODAY, YESTERDAY } from '@/features/food/testFixtures';
import { goalSpoken } from '@/features/food/logic/reached';
import { totalOf, portionsOf } from '@/features/food/logic/numbers';
import { workoutSpoken } from '@/features/workout/logic/spoken';
import { entryFixture, overviewFixture, workoutFixture } from '@/features/workout/testFixtures';
import { focusSpoken } from '@/features/focus/logic/spoken';
import { focusFixture } from '@/features/focus/testFixtures';
import { createSpokenChoice } from './choice';
import { hi, wellDone } from './words';

const set = (amount: number | null, distance_meters: number | null = null) => ({
  amount,
  load_grams: null,
  distance_meters,
});
const walk = (sets: ReturnType<typeof set>[], measure: 'minutes' | 'steps' = 'minutes') =>
  workoutFixture('2027-01-18', { entries: [{ ...entryFixture(), measure, sets }] });

test('only the first name, and no name is fine', () => {
  expect(wellDone(' Sam  Taylor ')).toBe('Well done, Sam.');
  expect(wellDone('')).toBe('Well done.');
  expect(hi('Sam')).toBe('Hi, Sam.');
});

test('a walk or run says distance and time, in the person’s own unit', () => {
  expect(workoutSpoken(walk([set(41, 8530)]), 'lb')).toBe('5.3 miles. 41 minutes.');
  expect(workoutSpoken(walk([set(1, 1000)]), 'kg')).toBe('1 kilometer. 1 minute.');
  expect(workoutSpoken(walk([set(20), set(null)]), 'kg')).toBe('20 minutes.');
  expect(workoutSpoken(walk([set(6000)], 'steps'), 'kg')).toBe('6,000 steps.');
});

test('a workout says how much and how long, never the weights', () => {
  const workout = workoutFixture('2027-01-18');
  const words = workoutSpoken(workout, 'kg');
  expect(words).toMatch(/^\d+ exercises?\. \d+ minutes?\.$/);
  // The past is only mentioned when it is known.
  expect(workoutSpoken(workout, 'kg', overviewFixture({ recent_workouts: [workout] }))).toBe(
    `${words} Your first one. Starting is the hardest part.`,
  );
});

test('it compares with the time before, and says yesterday when it was yesterday', () => {
  const said = (now: ReturnType<typeof walk>, before: ReturnType<typeof walk>, date: string) => {
    const old = {
      ...before,
      id: 'old',
      local_date: date,
      started_at: `${date}T17:00:00Z`,
      finished_at: `${date}T17:45:00Z`,
    };
    return workoutSpoken(now, 'lb', overviewFixture({ recent_workouts: [now, old] }));
  };
  const now = walk([set(41, 8530)]);
  const start = '5.3 miles. 41 minutes. ';
  expect(said(now, walk([set(43, 8530)]), '2027-01-17')).toBe(
    `${start}2 minutes faster than yesterday.`,
  );
  expect(said(now, walk([set(43, 8530)]), '2027-01-12')).toBe(
    `${start}2 minutes faster than last time.`,
  );
  expect(said(now, walk([set(30, 7000)]), '2027-01-12')).toBe(
    `${start}0.9 miles farther than last time.`,
  );
  // A shorter way in less time is not faster, and worse is never said.
  expect(said(now, walk([set(50, 9800)]), '2027-01-12')).not.toMatch(/faster|farther|more than/);
  const reps = workoutFixture('2027-01-18', { entries: [entryFixture([12, 12, 12])] });
  expect(
    said(
      reps,
      workoutFixture('2027-01-12', { entries: [entryFixture([12, 11, 11])] }),
      '2027-01-12',
    ),
  ).toMatch(/Bench press, 2 reps more than last time\.$/);
  expect(
    said(
      reps,
      workoutFixture('2027-01-12', { entries: [entryFixture([12, 12, 12], 35_000)] }),
      '2027-01-12',
    ),
  ).toMatch(/Bench press, heavier than last time\.$/);
});

test('focus says minutes, compares the days, and nothing about the task', () => {
  const round = {
    id: 'r',
    startedAt: 0,
    endedAt: 0,
    focusedMs: 25 * 60_000,
    minutes: 25,
    saved: false,
  };
  const view = (yesterday: number, today: number, rounds: { id: string }[] = []) => {
    const base = focusFixture();
    const days = base.days.map((day, index) => ({
      ...day,
      focused_seconds: index === 6 ? today * 60 : index === 5 ? yesterday * 60 : 0,
    }));
    return { ...base, days, rounds: rounds as never };
  };
  const end = 'Time for a break.';
  expect(focusSpoken(round)).toBe(`25 minutes of focus, done. ${end}`);
  expect(focusSpoken(round, view(0, 0))).toBe(`25 minutes of focus, done. ${end}`);
  const more = `25 minutes of focus, done. That makes 50 minutes today, 10 more than yesterday. ${end}`;
  expect(focusSpoken(round, view(40, 25))).toBe(more);
  // The same when the server has this round already.
  expect(focusSpoken(round, view(40, 50, [{ id: 'r' }]))).toBe(more);
  expect(focusSpoken(round, view(90, 25))).toBe(
    `25 minutes of focus, done. That makes 50 minutes today. ${end}`,
  );
});

test('only the food that reaches the goal counts, and it never says a number', () => {
  const eggs = (id: number, changes = {}) => food(id, 'egg', 'lunch', changes);
  const both = [eggs(1), eggs(2)];
  const one = totalOf(portionsOf([both[0]!]), 'protein').value;
  expect(one).toBeGreaterThan(0);
  const said = (entries: typeof both, grams: number) =>
    goalSpoken(entries, [both[1]!.id], { protein_goal_grams: grams }, TODAY);
  const reached = 'You reached your protein goal today.';
  expect(said(both, one + 1)).toBe(reached);
  expect(said(both, one)).toBeUndefined();
  expect(said(both, one * 20)).toBeUndefined();
  const day = (quantity: number) => eggs(3, { local_date: YESTERDAY, quantity });
  expect(said([...both, day(2)], one + 1)).toBe(`${reached} Two days in a row.`);
  expect(said([...both, day(1)], one + 1)).toBe(`${reached} More than yesterday.`);
});

test('never chosen is not the same as no, and the phone keeps only on or off', async () => {
  const box: Record<string, string> = {};
  const storage = {
    getItem: async (key: string) => box[key] ?? null,
    setItem: async (key: string, value: string) => void (box[key] = value),
  };
  const choice = createSpokenChoice(storage);
  await choice.load('a');
  expect(choice.get('a')).toEqual({ ready: true, on: undefined });
  await choice.change('a', false);
  expect(box).toEqual({ '@pos/spoken-coach/v1/a': 'off' });
  const again = createSpokenChoice(storage);
  await again.load('a');
  expect(again.get('a').on).toBe(false);
  const broken = createSpokenChoice({ ...storage, getItem: () => Promise.reject(new Error('x')) });
  await broken.load('a');
  expect(broken.get('a')).toEqual({ ready: true, on: undefined });
});
