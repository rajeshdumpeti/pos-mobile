import {
  TODAY,
  ZONE,
  choiceFixture,
  overviewFixture,
  planFixture,
  uuid,
  workoutFixture,
} from '../testFixtures';
import type { WorkoutOverview } from '../types';
import { buildSchedule, weekOf } from './schedule';

const at = (changes: Partial<WorkoutOverview> = {}, today = TODAY) =>
  buildSchedule(overviewFixture(changes), today, ZONE);
const nameOn = (schedule: ReturnType<typeof at>, date: string) => schedule.sessionOn(date)?.name;

describe('whose turn it is', () => {
  it('starts with the first workout and takes turns on the training days', () => {
    const schedule = at();
    expect(nameOn(schedule, '2027-01-18')).toBe('Upper body');
    expect(nameOn(schedule, '2027-01-19')).toBeUndefined();
    expect(nameOn(schedule, '2027-01-20')).toBe('Legs');
    expect(nameOn(schedule, '2027-01-22')).toBe('Full body');
    expect(nameOn(schedule, '2027-01-25')).toBe('Upper body');
  });

  it('moves on after a finished workout, also on the same day', () => {
    const schedule = at({ recent_workouts: [workoutFixture(TODAY)] });
    expect(nameOn(schedule, TODAY)).toBeUndefined();
    expect(schedule.stateOf(TODAY)).toBe('done');
    expect(schedule.nextTrainingDay(TODAY)).toBe('2027-01-20');
    expect(nameOn(schedule, '2027-01-20')).toBe('Legs');
  });

  it('does not lose a turn when a day passes without a workout', () => {
    const schedule = at({ recent_workouts: [workoutFixture('2027-01-13')] });
    expect(schedule.stateOf('2027-01-15')).toBe('missed');
    expect(nameOn(schedule, TODAY)).toBe('Legs');
  });

  it('moves on after a skip, and an extra workout takes no turn', () => {
    const skipped = choiceFixture(TODAY, 'skipped', {
      plan_session_id: uuid(11),
      plan_session_position: 0,
    });
    const extra = workoutFixture(TODAY, {
      takes_plan_turn: false,
      plan_session_id: null,
      plan_session_position: null,
    });
    expect(nameOn(at({ day_choices: [skipped] }), '2027-01-20')).toBe('Legs');
    expect(nameOn(at({ recent_workouts: [extra] }), TODAY)).toBe('Upper body');
  });

  it('is finished for today by any workout of the plan, and does not ask for that one again', () => {
    // Upper body, Legs, Full body. Legs was done on the day of Upper body.
    const legs = workoutFixture(TODAY, {
      takes_plan_turn: false,
      plan_session_id: uuid(12),
      plan_session_position: 1,
    });
    const schedule = at({ recent_workouts: [legs] });
    expect(nameOn(schedule, TODAY)).toBeUndefined();
    expect(schedule.turn?.name).toBe('Upper body');
    expect(nameOn(schedule, '2027-01-20')).toBe('Upper body');
    expect(nameOn(schedule, '2027-01-22')).toBe('Full body');
    // The round after that has every workout again.
    expect(nameOn(schedule, '2027-01-25')).toBe('Upper body');
    expect(nameOn(schedule, '2027-01-27')).toBe('Legs');
    // The same when Upper body is really done on Wednesday.
    const upper = workoutFixture('2027-01-20');
    const later = at({ recent_workouts: [upper, legs] }, '2027-01-20');
    expect(nameOn(later, '2027-01-22')).toBe('Full body');
    expect(nameOn(later, '2027-01-27')).toBe('Legs');
  });

  it('uses the latest event, whatever order they arrive in', () => {
    const first = workoutFixture('2027-01-13');
    const second = workoutFixture('2027-01-15', {
      plan_session_id: uuid(12),
      plan_session_position: 1,
    });
    expect(nameOn(at({ recent_workouts: [first, second] }), TODAY)).toBe('Full body');
    expect(nameOn(at({ recent_workouts: [second, first] }), TODAY)).toBe('Full body');
  });

  it('forgets turns of an earlier plan', () => {
    const plan = planFixture({ rotation_from: '2027-01-17T12:00:00Z' });
    expect(nameOn(at({ plan, recent_workouts: [workoutFixture('2027-01-15')] }), TODAY)).toBe(
      'Upper body',
    );
  });

  it('continues with the workout that took the place of a removed one', () => {
    const full = planFixture();
    const plan = { ...full, sessions: [full.sessions[0]!, full.sessions[2]!] };
    const legs = workoutFixture('2027-01-15', {
      plan_session_id: uuid(12),
      plan_session_position: 1,
    });
    expect(nameOn(at({ plan, recent_workouts: [legs] }), TODAY)).toBe('Full body');
    const last = workoutFixture('2027-01-15', {
      plan_session_id: uuid(99),
      plan_session_position: 2,
    });
    expect(nameOn(at({ plan, recent_workouts: [last] }), TODAY)).toBe('Upper body');
  });
});

describe('days', () => {
  it('moves a workout to another day', () => {
    const schedule = at({
      day_choices: [choiceFixture(TODAY, 'moved'), choiceFixture('2027-01-19', 'added')],
    });
    expect(schedule.stateOf(TODAY)).toBe('rest');
    expect(nameOn(schedule, '2027-01-19')).toBe('Upper body');
    expect(nameOn(schedule, '2027-01-20')).toBe('Legs');
  });

  it('keeps a day missed when the answer came later, and remembers the answer', () => {
    const answer = choiceFixture('2027-01-15', 'moved', { decided_at: '2027-01-18T14:00:00Z' });
    const schedule = at({ day_choices: [answer] });
    expect(schedule.stateOf('2027-01-15')).toBe('missed');
    expect(schedule.choiceOn('2027-01-15')).toEqual(answer);
  });

  it('keeps the training days that earlier weeks had', () => {
    const plan = planFixture({
      schedules: [
        { from_date: '2027-01-11', weekdays: [1, 3, 5] },
        { from_date: TODAY, weekdays: [2, 4] },
      ],
    });
    const schedule = at({ plan });
    expect(schedule.stateOf('2027-01-13')).toBe('missed');
    expect(schedule.stateOf('2027-01-12')).toBe('rest');
    expect(schedule.stateOf('2027-01-19')).toBe('planned');
    expect(schedule.stateOf('2027-01-20')).toBe('rest');
    expect(schedule.stateOf('2027-01-08')).toBe('before');
  });

  it('counts a week honestly', () => {
    const week = weekOf(
      at({ recent_workouts: [workoutFixture('2027-01-18')] }, '2027-01-21'),
      '2027-01-21',
    );
    expect(week.days.map((day) => day.state)).toEqual([
      'done',
      'rest',
      'missed',
      'rest',
      'planned',
      'rest',
      'rest',
    ]);
    expect([week.done, week.goal]).toEqual([1, 3]);
  });

  it('has no training days without a plan, but still shows what was done', () => {
    const schedule = at({ plan: null, recent_workouts: [workoutFixture('2027-01-17')] });
    expect(schedule.nextTrainingDay(TODAY)).toBeUndefined();
    expect(schedule.sessionOn(TODAY)).toBeUndefined();
    expect(schedule.stateOf('2027-01-17')).toBe('done');
    expect(schedule.stateOf(TODAY)).toBe('before');
  });
});
