import { choiceFixture, overviewFixture, planFixture, uuid, workoutFixture } from '../testFixtures';
import type { DayChange, DayChoice, WorkoutOverview } from '../types';
import { dayOptions, missedDay, undoChanges } from './days';
import { buildSchedule, weekOf } from './schedule';
import { todayCoach } from './words';

// The plan trains on Monday, Wednesday and Friday. January 23, 2027 is a Saturday.
const SATURDAY = '2027-01-23';
const wednesday = workoutFixture('2027-01-20', { plan_session_id: uuid(11) });
const facts = (changes: Partial<WorkoutOverview> = {}) =>
  overviewFixture({ recent_workouts: [wednesday], ...changes });
const on = (overview: WorkoutOverview, today = SATURDAY) =>
  buildSchedule(overview, today, 'America/New_York');
/** What the server keeps after these changes. */
const after = (
  overview: WorkoutOverview,
  changes: readonly DayChange[],
  day = SATURDAY,
): WorkoutOverview => ({
  ...overview,
  day_choices: [
    ...overview.day_choices.filter(
      (item) => !changes.some((change) => change.local_date === item.local_date),
    ),
    ...changes
      .filter((change) => change.choice)
      .map((change) =>
        choiceFixture(change.local_date, change.choice as DayChoice['choice'], {
          decided_at: `${day}T15:00:00Z`,
          plan_session_id: change.plan_session_id ?? null,
          plan_session_position: change.plan_session_id ? 1 : null,
        }),
      ),
  ],
});
const pick = (overview: WorkoutOverview, date: string, key: string, today = SATURDAY) =>
  dayOptions(on(overview, today), date).find((option) => option.key === key)!;

describe('a day that did not happen', () => {
  it('is asked about once, for less than a week, and never on a training day', () => {
    expect(missedDay(on(facts()))).toBe('2027-01-22');
    expect(missedDay(on(facts(), '2027-01-24'))).toBe('2027-01-22');
    // Monday: Friday's workout simply comes next.
    expect(missedDay(on(facts(), '2027-01-25'))).toBeUndefined();
    expect(on(facts(), '2027-01-25').sessionOn('2027-01-25')?.name).toBe('Legs');
    // Long away: only the last one, not a pile.
    expect(missedDay(on(facts(), '2027-02-13'))).toBe('2027-02-12');
  });
  it('is not asked when the plan went on, today is used or there is no plan', () => {
    const later = workoutFixture('2027-01-22');
    expect(missedDay(on(facts({ recent_workouts: [later, wednesday] })))).toBeUndefined();
    const today = workoutFixture(SATURDAY, { takes_plan_turn: false, plan_session_id: null });
    expect(missedDay(on(facts({ recent_workouts: [today, wednesday] })))).toBeUndefined();
    expect(missedDay(on(facts({ plan: null })))).toBeUndefined();
  });
  it('do it today: the same workout, one time, and the week still has three', () => {
    const next = after(facts(), pick(facts(), '2027-01-22', 'today').changes);
    const schedule = on(next);
    expect(schedule.sessionOn(SATURDAY)?.name).toBe('Legs');
    expect(schedule.sessionOn('2027-01-25')?.name).toBe('Full body');
    expect(missedDay(schedule)).toBeUndefined();
    expect(weekOf(schedule, SATURDAY).goal).toBe(weekOf(on(facts()), SATURDAY).goal);
    // It did not happen on Saturday either: asked about Saturday, not again about Friday.
    expect(missedDay(on(next, '2027-01-24'))).toBe(SATURDAY);
  });
  it('next time: nothing is lost and the others move with it', () => {
    const option = pick(facts(), '2027-01-22', 'next');
    expect(option.title).toBe('Do it on Monday');
    const schedule = on(after(facts(), option.changes));
    expect(missedDay(schedule)).toBeUndefined();
    expect(schedule.sessionOn('2027-01-25')?.name).toBe('Legs');
  });
  it('skip: the plan goes on with the next one', () => {
    const schedule = on(after(facts(), pick(facts(), '2027-01-22', 'skip').changes));
    expect(schedule.stateOf('2027-01-22')).toBe('skipped');
    expect(missedDay(schedule)).toBeUndefined();
    expect(schedule.sessionOn('2027-01-25')?.name).toBe('Full body');
  });
});

describe('not today', () => {
  const MONDAY = '2027-01-25';
  it('tomorrow is offered only when it is free', () => {
    const keys = (overview: WorkoutOverview) =>
      dayOptions(on(overview, MONDAY), MONDAY).map((option) => option.key);
    expect(keys(facts())).toEqual(['tomorrow', 'next', 'skip']);
    const daily = planFixture({ schedules: [{ from_date: '2027-01-04', weekdays: [1, 2, 5] }] });
    expect(keys(facts({ plan: daily }))).toEqual(['next', 'skip']);
    expect(pick(facts({ plan: daily }), MONDAY, 'next', MONDAY).title).toBe('Do it tomorrow');
    expect(dayOptions(on(facts({ plan: null }), MONDAY), MONDAY)).toEqual([]);
  });
  it('moves to tomorrow and today becomes a rest day', () => {
    const schedule = on(
      after(facts(), pick(facts(), MONDAY, 'tomorrow', MONDAY).changes, MONDAY),
      MONDAY,
    );
    expect(schedule.stateOf(MONDAY)).toBe('rest');
    expect(schedule.sessionOn('2027-01-26')?.name).toBe('Legs');
    expect(schedule.sessionOn('2027-01-27')?.name).toBe('Full body');
    expect(weekOf(schedule, MONDAY).goal).toBe(3);
  });
});

test('undo brings back exactly what was there', () => {
  const before = facts({
    day_choices: [
      choiceFixture(SATURDAY, 'added'),
      choiceFixture('2027-01-19', 'skipped', { plan_session_id: uuid(12) }),
      choiceFixture('2027-01-18', 'skipped'),
    ],
  });
  const change = (local_date: string): DayChange => ({ local_date, choice: 'moved' });
  expect(
    undoChanges(on(before), [
      change('2027-01-22'),
      change(SATURDAY),
      change('2027-01-19'),
      change('2027-01-18'),
    ]),
  ).toEqual([
    { local_date: '2027-01-22', choice: null },
    { local_date: SATURDAY, choice: 'added' },
    { local_date: '2027-01-19', choice: 'skipped', plan_session_id: uuid(12) },
    // Its session is gone from the plan, so the server could not take it.
    { local_date: '2027-01-18', choice: null },
  ]);
});

test('very sore yesterday: the coach says go lighter', () => {
  const overview = facts({
    rest_notes: [{ local_date: '2027-01-24', feeling: 'very_sore', note: null }],
  });
  expect(todayCoach(overview, on(overview, '2027-01-25')).reason).toMatch(/very sore/);
  expect(todayCoach(overview, on(overview, '2027-01-27')).reason).not.toMatch(/very sore/);
});
