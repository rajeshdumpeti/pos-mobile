import {
  TODAY,
  ZONE,
  entryFixture,
  overviewFixture,
  planFixture,
  uuid,
  workoutFixture,
} from '../testFixtures';
import type { DaySetup, WorkoutOverview } from '../types';
import { buildSchedule } from './schedule';
import {
  answerRow,
  answerTime,
  changesNothing,
  dayOf,
  dayWord,
  hear,
  isAnswered,
  nowOn,
  plannedFor,
  sessionFor,
  silence,
  talkDone,
  talkProblem,
  talkSetup,
  talkTraining,
  timeQuestion,
  usualDay,
  type Talk,
  type TalkFacts,
} from './talk';
import { begin, setDone, type Training } from './training';

let ids = 0;
function facts(
  changes: Partial<WorkoutOverview> = {},
  more: Partial<TalkFacts> = {},
  today = TODAY,
): TalkFacts {
  const overview = overviewFixture(changes);
  return {
    overview,
    plan: overview.plan,
    schedule: buildSchedule(overview, today, ZONE),
    training: null,
    unit: 'kg',
    experience: 'some',
    mine: [],
    today,
    now: 8 * 60,
    newId: () => `id${(ids += 1)}`,
    ...more,
  };
}
const said = (talk: Talk, now: TalkFacts) =>
  talk.rows.map((row) => {
    const one = plannedFor(row, talk, now);
    return one && [one.exercise_key, one.what, one.set_count, one.target_amount, one.load_grams];
  });
const going = (now: TalkFacts): Training =>
  begin(now.schedule!.sessionOn(TODAY), {
    facts: now.overview,
    today: TODAY,
    unit: 'kg',
    id: uuid(99),
    now: 1,
    zone: ZONE,
    restSeconds: 90,
    takesTurn: true,
  });

test('his evening: the time is asked, the exercise is asked, then today is ready', () => {
  const now = facts();
  let talk = hear(silence, 'Gym this evening, dumbbell 20 kg 10 reps each 3 sets', now);
  expect(isAnswered(talk, now.now)).toBe(false);
  expect(timeQuestion(talk, now.now)).toEqual({
    title: 'What time this evening?',
    times: ['17:00', '18:00', '19:00'],
  });
  // The usual time comes first, and hours that have passed are not offered.
  expect(timeQuestion(talk, now.now, '18:30')?.times).toEqual(['18:30', '17:00', '18:00']);
  expect(timeQuestion(talk, 18 * 60 + 5)?.times).toEqual(['19:00', '20:00', '21:00']);
  talk = answerTime(talk, '18:00');
  const [row] = talk.rows;
  talk = answerRow(talk, row!.id, row!.said.choices[0]!, '');
  expect(isAnswered(talk, now.now)).toBe(true);
  expect(talkSetup(talk, now)).toEqual({
    plan_session_id: null,
    start_time: '18:00',
    exercises: [
      {
        exercise_key: 'biceps_curl',
        exercise_name: 'Biceps curl',
        measure: 'load_reps',
        area: 'arms',
        change: 'added',
        set_count: 3,
        target_amount: 10,
        load_grams: 20_000,
        set_amounts: null,
      },
    ],
  });
  expect(talkDone(talk, now)).toBe('Today is ready');
});

test('a time that has passed is asked again, late in the day too', () => {
  const talk = hear(silence, 'gym at 6 am', facts());
  expect(timeQuestion(talk, 8 * 60 + 10)).toMatchObject({ times: ['09:00', '10:00', '11:00'] });
  expect(timeQuestion(talk, 23 * 60 + 30)?.times).toEqual([]);
  expect(isAnswered(answerTime(talk, undefined), 23 * 60 + 30)).toBe(true);
});

test('what the plan or the last time knows is filled in, a weight never is', () => {
  const curls = workoutFixture('2027-01-15', {
    entries: [
      entryFixture([10, 10], 14_000, { exercise_key: 'biceps_curl', planned_set_count: 0 }),
    ],
    plan_session_id: null,
    takes_plan_turn: false,
  });
  const none = facts();
  // Bench is in the plan already. Only other numbers change something.
  expect(said(hear(silence, 'bench', none), none)).toEqual([
    ['bench_press', 'same', 3, 12, 40_000],
  ]);
  expect(changesNothing(hear(silence, 'bench', none), none)).toBe(true);
  expect(said(hear(silence, 'bench 45 kg', none), none)).toEqual([
    ['bench_press', 'changed', 3, 12, 45_000],
  ]);
  expect(said(hear(silence, 'biceps curls', none), none)).toEqual([
    ['biceps_curl', 'new', 3, 10, null],
  ]);
  const known = facts({ recent_workouts: [curls] });
  expect(said(hear(silence, 'biceps curls 3 sets of 12', known), known)[0]?.[4]).toBeGreaterThan(0);
  // Pounds stay exact, and are shown as they were said.
  const talk = hear(silence, 'bench 100 pounds', none);
  expect(plannedFor(talk.rows[0]!, talk, none)).toMatchObject({
    load_grams: 45_359,
    saidLoad: '100 lb',
  });
  // Not how it is counted: the usual number stays.
  expect(said(hear(silence, 'bench 30 seconds', none), none)[0]?.[3]).toBe(12);
});

test('another workout, and what was said stays when it changes', () => {
  const now = facts();
  const talk = hear(hear(silence, 'bench 45 kg 3 sets of 8', now), 'legs today', now);
  // Bench press is not in Legs, so now it is an extra one.
  expect(said(talk, now)).toEqual([['bench_press', 'new', 3, 8, 45_000]]);
  expect(talkSetup(talk, now)).toMatchObject({
    plan_session_id: uuid(12),
    exercises: [{ exercise_key: 'bench_press', change: 'added' }],
  });
});

test('saying more adds, and saying it again changes', () => {
  const now = facts();
  const first = hear(silence, 'gym at 6 squats 60 kg 3 sets of 8', now);
  const more = hear(first, 'and squats 65 kg 3 sets of 5 and plank', now);
  expect(more.time).toBe('18:00');
  expect(said(more, now)).toEqual([
    ['squat', 'new', 3, 5, 65_000],
    ['plank', 'new', 3, 30, null],
  ]);
  const [squat] = more.rows;
  const edited = {
    ...more,
    rows: more.rows.map((row) =>
      row === squat ? { ...row, numbers: { sets: 4, amount: 6, loadGrams: 62_000 } } : row,
    ),
  };
  expect(said(edited, now)[0]).toEqual(['squat', 'new', 4, 6, 62_000]);
});

test('today keeps what was prepared before', () => {
  const before: DaySetup = {
    local_date: TODAY,
    plan_session_id: uuid(12),
    start_time: '18:00',
    set_at: `${TODAY}T12:00:00Z`,
    exercises: [],
  };
  const now = facts({ day_setups: [before] });
  const setup = talkSetup(hear(silence, 'add plank', now), now);
  expect(setup).toMatchObject({
    plan_session_id: uuid(12),
    start_time: '18:00',
    exercises: [{ exercise_key: 'plank', change: 'added' }],
  });
});

test('a new name is a new exercise, "None" takes the question away', () => {
  const now = facts();
  const talk = hear(
    silence,
    'face pull 15 kg 3 sets of 12 and hammer curl 10 kg 3 sets of 10',
    now,
  );
  expect(talk.rows[0]!.exercise).toMatchObject({ name: 'Face pull', area: 'other' });
  expect(talk.rows[1]!.exercise).toBeUndefined();
  const own = answerRow(talk, talk.rows[1]!.id, 'own', 'abc');
  expect(own.rows[1]!.exercise).toMatchObject({ key: 'own_abc', name: 'Hammer curl' });
  expect(answerRow(talk, talk.rows[1]!.id, 'none', '').rows).toHaveLength(1);
});

test('at the gym exercises go into the workout, and nothing is ever done by speaking', () => {
  const quiet = facts();
  const start = setDone(going(quiet), 0, true, 2);
  const now = { ...quiet, training: start };
  const talk = hear(silence, 'legs at 7, plank 60 seconds 3 sets and bench 45 kg 4 sets of 8', now);
  // When and which workout mean nothing any more.
  expect([talk.time, talk.sessionId]).toEqual([undefined, undefined]);
  const next = talkTraining(start, talk, now);
  expect(next.exercises.map((item) => [item.key, item.plannedSets])).toEqual([
    ['bench_press', 3],
    ['plank', 0],
  ]);
  const [bench, plank] = next.exercises;
  // The finished set stays as it was done. The other three get the new numbers.
  expect(bench!.sets.map((set) => [set.done, set.amount, set.loadGrams])).toEqual([
    [true, 12, 40_000],
    [false, 8, 45_000],
    [false, 8, 45_000],
    [false, 8, 45_000],
  ]);
  expect(plank!.sets.map((set) => [set.done, set.amount])).toEqual(Array(3).fill([false, 60]));
  expect(start.exercises).toHaveLength(1);
  // All sets done, said again: that many more.
  const all = [0, 1, 2].reduce((one, index) => setDone(one, index, true, 3), going(quiet));
  const again = { ...quiet, training: all };
  const more = talkTraining(all, hear(silence, 'bench 45 kg 2 sets of 8', again), again);
  expect(more.exercises[0]!.sets.map((set) => set.done)).toEqual([true, true, true, false, false]);
});

test('too many exercises are refused before the server is asked', () => {
  const full: DaySetup = {
    local_date: TODAY,
    plan_session_id: null,
    start_time: null,
    set_at: `${TODAY}T12:00:00Z`,
    exercises: Array.from({ length: 29 }, (_, index) => ({
      exercise_key: `own_${index}`,
      exercise_name: `Own ${index}`,
      measure: 'reps' as const,
      area: 'other' as const,
      change: 'added' as const,
      set_count: 1,
      target_amount: 1,
      load_grams: null,
      set_amounts: null,
    })),
  };
  const now = facts({ day_setups: [full] });
  expect(talkProblem(hear(silence, 'add plank', now), now)).toContain('30 exercises');
  expect(talkProblem(hear(silence, 'gym at 6', now), now)).toBeUndefined();
});

test('without a plan nothing breaks', () => {
  const now = facts({ plan: null });
  expect(said(hear(silence, 'bench 40 kg 3 sets of 10', now), now)[0]?.[1]).toBe('new');
  expect(planFixture().sessions).toHaveLength(3);
});

/* ---------- the next workout, rest days, same as last time ---------- */

const doneToday = workoutFixture(TODAY, {
  entries: [entryFixture([12, 12, 12])],
  plan_session_id: uuid(11),
  takes_plan_turn: true,
});

test('after today’s workout the coach prepares the next one', () => {
  const now = facts({ recent_workouts: [doneToday] });
  const day = usualDay(now.schedule, TODAY);
  expect(day).toBe('2027-01-20');
  const talk = hear(silence, 'biceps curl 8 kg 3 sets of 10', now);
  expect(dayWord(talk, now)).toBe('Wednesday');
  expect(talkDone(talk, now)).toBe('Biceps curl added for Wednesday');
  // Another whole workout today is not possible any more, so it is for Wednesday too.
  expect(dayOf(hear(silence, 'legs today', now), now)).toBe('2027-01-20');
  // An exercise today still is.
  expect(dayOf(hear(silence, 'walk 5,000 steps today', now), now)).toBe(TODAY);
  const six = hear(silence, 'at 6', now);
  expect(timeQuestion(six, nowOn(six, now))?.times).toEqual(['06:00', '18:00']);
  expect(talkSetup(answerTime(six, '18:00'), now)).toMatchObject({ start_time: '18:00' });
});

test('a walk on a rest day brings no workout, a time does', () => {
  const now = facts({}, {}, '2027-01-19');
  const walk = hear(silence, 'walk 6,000 steps', now);
  expect(sessionFor(walk, now)).toBeUndefined();
  expect(talkSetup(walk, now)).toMatchObject({
    plan_session_id: null,
    exercises: [{ exercise_key: 'walk_steps', change: 'added', target_amount: 6000 }],
  });
  const gym = hear(silence, 'gym at 7 pm', now);
  expect(talkSetup(gym, now)).toMatchObject({
    plan_session_id: now.schedule!.turn!.id,
    start_time: '19:00',
  });
});

test('same as last time keeps every number, and says so when nothing goes up anyway', () => {
  const before = workoutFixture('2027-01-15', {
    entries: [entryFixture([12, 12, 12])],
    plan_session_id: null,
    takes_plan_turn: false,
  });
  const now = facts({ recent_workouts: [before] });
  const talk = hear(silence, 'Same as last week', now);
  expect(changesNothing(talk, now)).toBe(false);
  expect(talkSetup(talk, now).exercises).toMatchObject([
    { exercise_key: 'bench_press', change: 'changed', target_amount: 12, load_grams: 40_000 },
  ]);
  const first = facts();
  expect(changesNothing(hear(silence, 'Same as last week', first), first)).toBe(true);
});
