import {
  TODAY,
  ZONE,
  choiceFixture,
  entryFixture,
  exerciseFixture,
  overviewFixture,
  planFixture,
  uuid,
  workoutFixture,
} from '../testFixtures';
import type { DaySetup, SetupExercise, WorkoutOverview } from '../types';
import { nextStep } from './coach';
import { putExercises, takeOut, valuesOf } from './daySetup';
import { trainingReminders } from './dayReminder';
import { dayOptions } from './days';
import { paceOf, withPace } from './pace';
import { buildSchedule } from './schedule';
import { begin, finish, setDone } from './training';
import { plannedRow, todayCoach } from './words';

const LEGS = uuid(12);
const setup = (changes: Partial<DaySetup> = {}): DaySetup => ({
  local_date: TODAY,
  plan_session_id: null,
  start_time: null,
  exercises: [],
  set_at: `${TODAY}T14:00:00Z`,
  ...changes,
});
const curl: SetupExercise = {
  exercise_key: 'biceps_curl',
  exercise_name: 'Biceps curl',
  measure: 'load_reps',
  area: 'arms',
  change: 'added',
  set_count: 3,
  target_amount: 8,
  load_grams: 20_000,
  set_amounts: [12, 10, 8],
};
const bench: SetupExercise = {
  ...curl,
  exercise_key: 'bench_press',
  exercise_name: 'Bench press',
  area: 'chest',
  change: 'changed',
  target_amount: 6,
  load_grams: 45_000,
  set_amounts: null,
};
const scheduleOf = (changes: Partial<WorkoutOverview>, today = TODAY) =>
  buildSchedule(overviewFixture(changes), today, ZONE);
const names = (schedule: ReturnType<typeof scheduleOf>, date = TODAY) =>
  schedule.sessionOn(date)?.exercises.map((item) => item.exercise_name);

test('added and changed exercises are laid over today and never change the plan', () => {
  const overview = overviewFixture({ day_setups: [setup({ exercises: [bench, curl] })] });
  const schedule = buildSchedule(overview, TODAY, ZONE);
  const session = schedule.sessionOn(TODAY)!;
  expect(session.name).toBe('Upper body');
  expect(names(schedule)).toEqual(['Bench press', 'Biceps curl']);
  expect(overview.plan).toEqual(planFixture());
  const [changed, added] = session.exercises;
  expect(nextStep(changed!, overview, TODAY, 'kg')).toMatchObject({
    amount: 6,
    loadGrams: 45_000,
    why: 'Your numbers for today.',
  });
  expect(plannedRow(added!, nextStep(added!, overview, TODAY, 'kg'), 'kg')).toMatchObject({
    line: 'Added by you',
    value: '20 kg',
    valueLine: '12, 10, 8 reps',
  });
  // The next Upper body is the plan's own again.
  expect(names(schedule, '2027-01-25')).toEqual(['Bench press']);
});

test('at the gym everything is filled in, and an added one never looks like a missed plan', () => {
  const overview = overviewFixture({ day_setups: [setup({ exercises: [bench, curl] })] });
  const session = buildSchedule(overview, TODAY, ZONE).sessionOn(TODAY);
  const now = Date.parse(`${TODAY}T23:00:00Z`);
  const training = begin(session, {
    facts: overview,
    today: TODAY,
    unit: 'kg',
    id: uuid(99),
    now,
    zone: ZONE,
    restSeconds: 90,
    takesTurn: true,
  });
  expect(
    training.exercises.map((item) => [item.name, item.plannedSets, item.sets.map((s) => s.amount)]),
  ).toEqual([
    ['Bench press', 3, [6, 6, 6]],
    ['Biceps curl', 0, [12, 10, 8]],
  ]);
  // Nothing is done before the person says so.
  expect(training.exercises.some((item) => item.sets.some((set) => set.done))).toBe(false);
  const body = finish(setDone(training, 0, true, now), now);
  expect(body.entries[1]).toMatchObject({ planned_set_count: 0, sets: [{ amount: null }, {}, {}] });
});

test('without a weight the last one counts, and otherwise the person finds it', () => {
  const quiet = { ...curl, load_grams: null, set_amounts: null };
  const step = (recent: WorkoutOverview['recent_workouts']) => {
    const overview = overviewFixture({
      recent_workouts: recent,
      day_setups: [setup({ exercises: [quiet] })],
    });
    const session = buildSchedule(overview, TODAY, ZONE).sessionOn(TODAY)!;
    return nextStep(session.exercises[1]!, overview, TODAY, 'kg');
  };
  expect(step([])).toMatchObject({
    loadGrams: null,
    why: expect.stringContaining('Pick a weight'),
  });
  const before = workoutFixture('2027-01-15', {
    entries: [entryFixture([10], 14_000, { exercise_key: 'biceps_curl' })],
    plan_session_id: null,
    takes_plan_turn: false,
  });
  expect(step([before])).toMatchObject({ loadGrams: 14_000, amount: 8 });
});

test('another workout today: the plan goes on with the one that was next', () => {
  const schedule = scheduleOf({
    day_setups: [setup({ plan_session_id: LEGS, exercises: [bench] })],
  });
  // Numbers for bench press mean nothing on a leg day, because it was only a change.
  expect(names(schedule)).toEqual(['Squat']);
  expect(schedule.turn?.name).toBe('Upper body');
  expect(schedule.sessionOn('2027-01-20')?.name).toBe('Upper body');
  expect(schedule.sessionOn('2027-01-22')?.name).toBe('Full body');
  // "Skip" would leave out Upper body, not Legs.
  expect(dayOptions(schedule, TODAY).map((option) => option.key)).toEqual(['tomorrow', 'next']);
});

test('preparing a rest day makes it a training day, and the latest decision wins', () => {
  const tuesday = '2027-01-19';
  const ready = setup({ local_date: tuesday, start_time: '18:00', set_at: `${tuesday}T14:00:00Z` });
  expect(scheduleOf({ day_setups: [ready] }, tuesday).stateOf(tuesday)).toBe('planned');
  const choice = (at: string) =>
    choiceFixture(tuesday, 'moved', { decided_at: `${tuesday}T${at}Z` });
  const later = scheduleOf({ day_setups: [ready], day_choices: [choice('15:00:00')] }, tuesday);
  expect([later.stateOf(tuesday), later.setupOn(tuesday)]).toEqual(['rest', undefined]);
  const earlier = scheduleOf({ day_setups: [ready], day_choices: [choice('13:00:00')] }, tuesday);
  expect(earlier.sessionOn(tuesday)?.name).toBe('Upper body');
});

test('the reminder comes at the time that was said, also when the daily one is off', () => {
  const now = Date.parse(`${TODAY}T15:00:00Z`);
  const schedule = scheduleOf({ day_setups: [setup({ start_time: '18:00' })] });
  const at = (on: boolean) =>
    trainingReminders(schedule, { on, time: '07:30', names: true }, now).map((one) =>
      one.trigger.kind === 'at' ? one.trigger.instant : '',
    );
  expect(at(false)).toEqual(['2027-01-18T23:00:00.000Z']);
  expect(at(true).slice(0, 2)).toEqual(['2027-01-18T23:00:00.000Z', '2027-01-20T12:30:00.000Z']);
  expect(todayCoach(overviewFixture(), schedule).headline).toBe('Upper body at 6:00 PM');
});

test('taking out leaves out one of the plan and forgets one that was added', () => {
  const planned = exerciseFixture();
  const start = putExercises(valuesOf(undefined), [curl, bench]);
  const without = takeOut(start, planned, true);
  expect(without.exercises.map((item) => [item.exercise_key, item.change])).toEqual([
    ['biceps_curl', 'added'],
    ['bench_press', 'left_out'],
  ]);
  const none = takeOut(without, { ...planned, exercise_key: 'biceps_curl' }, false);
  expect(none.exercises).toHaveLength(1);
  // An empty workout helps nobody: with everything out, the plan stays.
  expect(names(scheduleOf({ day_setups: [setup(none)] }))).toEqual(['Bench press']);
  // Said again, it is back.
  expect(putExercises(none, [bench]).exercises).toEqual([bench]);
});

test('an older server or a phone copy without day setups changes nothing', () => {
  const overview = overviewFixture();
  delete overview.day_setups;
  expect(names(buildSchedule(overview, TODAY, ZONE))).toEqual(['Bench press']);
});

/* ---------- something extra ---------- */

const REST = '2027-01-19';
const walk: SetupExercise = {
  exercise_key: 'walk_steps',
  exercise_name: 'Walk',
  measure: 'steps',
  area: 'cardio',
  change: 'added',
  set_count: 1,
  target_amount: 6000,
  load_grams: null,
  set_amounts: null,
};
const extras = (schedule: ReturnType<typeof scheduleOf>, date: string) =>
  schedule.extrasOn(date).map((item) => item.exercise_name);

test('something extra on a rest day stays extra: no workout of the plan, no turn, no missed day', () => {
  const plain = scheduleOf({});
  const day = setup({ local_date: REST, exercises: [walk] });
  const schedule = scheduleOf({ day_setups: [day] });
  expect(extras(schedule, REST)).toEqual(['Walk']);
  expect(schedule.sessionOn(REST)).toBeUndefined();
  expect(schedule.stateOf(REST)).toBe('rest');
  expect(names(schedule, '2027-01-20')).toEqual(names(plain, '2027-01-20'));
  // Not done, and the day is over: nobody asks about it.
  expect(scheduleOf({ day_setups: [day] }, '2027-01-20').stateOf(REST)).toBe('rest');
  // On the day itself the coach names it.
  const today = scheduleOf({ day_setups: [day] }, REST);
  expect(todayCoach(overviewFixture(), today).headline).toBe('Walk today');
  expect(
    plannedRow(
      today.extrasOn(REST)[0]!,
      nextStep(today.extrasOn(REST)[0]!, overviewFixture(), REST, 'kg'),
      'kg',
    ).value,
  ).toBe('6,000 steps');
});

test('a chosen workout on a rest day brings the plan, with the extra in it', () => {
  const schedule = scheduleOf({
    day_setups: [setup({ local_date: REST, plan_session_id: LEGS, exercises: [walk] })],
  });
  expect(names(schedule, REST)).toContain('Walk');
  expect(extras(schedule, REST)).toEqual([]);
});

test('after today’s workout something extra can be added, and it goes once it is done', () => {
  const trained = workoutFixture(TODAY, { plan_session_id: uuid(11), takes_plan_turn: true });
  const day_setups = [setup({ exercises: [walk] })];
  expect(extras(scheduleOf({ recent_workouts: [trained], day_setups }), TODAY)).toEqual(['Walk']);
  const walked = workoutFixture(TODAY, {
    id: uuid(77),
    plan_session_id: null,
    takes_plan_turn: false,
    entries: [
      entryFixture([6400], null, {
        exercise_key: 'walk_steps',
        measure: 'steps',
        target_amount: 6000,
      }),
    ],
  });
  expect(extras(scheduleOf({ recent_workouts: [walked, trained], day_setups }), TODAY)).toEqual([]);
});

test('an extra gets a reminder only when it has a time of its own', () => {
  const at = Date.parse(`${TODAY}T15:00:00Z`);
  const off = { on: false, time: '18:00', names: true };
  const remind = (start_time: string | null) =>
    trainingReminders(
      scheduleOf({ day_setups: [setup({ local_date: REST, start_time, exercises: [walk] })] }),
      off,
      at,
    ).map((one) => [one.entityId, one.title]);
  expect(remind(null)).toEqual([]);
  expect(remind('07:00')).toEqual([[REST, 'Walk today']]);
});

test('a little more, or the same as last time, with one tap', () => {
  const overview = overviewFixture({
    recent_workouts: [
      workoutFixture('2027-01-15', {
        entries: [entryFixture([12, 12, 12])],
        plan_session_id: null,
        takes_plan_turn: false,
      }),
    ],
  });
  const session = buildSchedule(overview, TODAY, ZONE).sessionOn(TODAY)!;
  expect(paceOf(session, overview, TODAY, 'kg')).toBe('more');
  const same = withPace(valuesOf(undefined), 'same', session, overview, TODAY, 'kg');
  const calm = buildSchedule({ ...overview, day_setups: [setup(same)] }, TODAY, ZONE).sessionOn(
    TODAY,
  )!;
  expect(paceOf(calm, overview, TODAY, 'kg')).toBe('same');
  expect(nextStep(calm.exercises[0]!, overview, TODAY, 'kg')).toMatchObject({
    amount: 12,
    loadGrams: 40_000,
    why: 'Same as last time.',
  });
  expect(withPace(same, 'more', calm, overview, TODAY, 'kg').exercises).toEqual([]);
  // The very first time there is nothing to choose.
  const first = overviewFixture();
  expect(
    paceOf(buildSchedule(first, TODAY, ZONE).sessionOn(TODAY)!, first, TODAY, 'kg'),
  ).toBeUndefined();
});
