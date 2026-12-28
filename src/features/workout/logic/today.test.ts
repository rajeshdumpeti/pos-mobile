import {
  choiceFixture,
  entryFixture,
  overviewFixture,
  planFixture,
  uuid,
  workoutFixture,
} from '../testFixtures';
import type { WorkoutOverview } from '../types';
import { trainingReminders, type ReminderChoice } from './dayReminder';
import { buildSchedule } from './schedule';
import { trainingToday } from './today';
import { begin } from './training';
import { firstWeek, weekReport } from './week';

// The plan trains on Monday, Wednesday and Friday. January 18, 2027 is a Monday.
const ZONE = 'America/New_York';
const on = (overview: WorkoutOverview, today: string) => buildSchedule(overview, today, ZONE);
const say = (overview: WorkoutOverview, today: string) =>
  trainingToday(overview, on(overview, today), null);
const upper = workoutFixture('2027-01-18');

describe('what the coach on Today knows', () => {
  it('a training day: the workout and one line that is true', () => {
    expect(say(overviewFixture(), '2027-01-18')).toMatchObject({
      kind: 'planned',
      name: 'Upper body',
      note: 'First time, so we start light.',
    });
    const again = overviewFixture({
      recent_workouts: [workoutFixture('2027-01-15', { plan_session_id: uuid(13) })],
    });
    expect(say(again, '2027-01-18')).toMatchObject({ note: 'Bench press goes up: 42.5 kg × 10.' });
    const sore = { local_date: '2027-01-17', feeling: 'very_sore' as const, note: null };
    expect(say({ ...again, rest_notes: [sore] }, '2027-01-18')).toMatchObject({
      note: 'You felt very sore, so go lighter if you need.',
    });
    const hard = workoutFixture('2027-01-15', {
      plan_session_id: uuid(13),
      entries: [entryFixture([12, 9, 8])],
    });
    expect(say(overviewFixture({ recent_workouts: [hard] }), '2027-01-18')).toMatchObject({
      note: 'Same as last time.',
    });
  });
  it('done, missed and rest', () => {
    const overview = overviewFixture({ recent_workouts: [upper] });
    expect(say(overview, '2027-01-18')).toEqual({
      kind: 'done',
      id: upper.id,
      name: 'Upper body',
      finishedAt: Date.parse(upper.finished_at),
      note: '1 exercise goes up next time. Next: Legs, Wednesday.',
    });
    expect(say(overview, '2027-01-19')).toEqual({
      kind: 'rest',
      feeling: null,
      next: 'Next: Legs, tomorrow.',
    });
    expect(say(overview, '2027-01-21')).toEqual({
      kind: 'missed',
      date: '2027-01-20',
      day: 'Wednesday',
      name: 'Legs',
    });
    expect(say(overviewFixture({ plan: null }), '2027-01-19')).toBeUndefined();
  });
  it('a workout that is going on comes before everything', () => {
    const overview = overviewFixture();
    const training = begin(planFixture().sessions[0], {
      facts: overview,
      today: '2027-01-18',
      unit: 'kg',
      id: uuid(5),
      now: 0,
      zone: ZONE,
      restSeconds: 90,
      takesTurn: true,
    });
    expect(trainingToday(overview, on(overview, '2027-01-18'), training)).toEqual({
      kind: 'going',
      name: 'Upper body',
      line: '0 of 3 sets done',
    });
  });
});

describe('the reminder', () => {
  const choice: ReminderChoice = { on: true, time: '17:30', names: true };
  const morning = Date.parse('2027-01-18T14:00:00Z');
  const plan = (overview: WorkoutOverview, change: Partial<ReminderChoice> = {}, now = morning) =>
    trainingReminders(on(overview, '2027-01-18'), { ...choice, ...change }, now);
  it('one on every open training day of the week, and only the next one has a name', () => {
    const list = plan(overviewFixture());
    expect(list.map((item) => [item.entityId, item.title])).toEqual([
      ['2027-01-18', 'Upper body today'],
      ['2027-01-20', 'Training day'],
      ['2027-01-22', 'Training day'],
    ]);
    expect(list[0]).toMatchObject({
      trigger: { kind: 'at', instant: '2027-01-18T22:30:00.000Z' },
      target: { screen: 'training' },
    });
  });
  it('none after training, on a moved or skipped day, when it is off or the time is over', () => {
    const days = (overview: WorkoutOverview) => plan(overview).map((item) => item.entityId);
    expect(days(overviewFixture({ recent_workouts: [upper] }))).toEqual([
      '2027-01-20',
      '2027-01-22',
    ]);
    const moved = [choiceFixture('2027-01-18', 'moved'), choiceFixture('2027-01-19', 'added')];
    expect(days(overviewFixture({ day_choices: moved }))[0]).toBe('2027-01-19');
    expect(plan(overviewFixture(), { on: false })).toEqual([]);
    expect(plan(overviewFixture({ plan: null }))).toEqual([]);
    // Today's time is over and nobody trained: Wednesday must not promise a workout by name.
    const evening = plan(overviewFixture(), {}, Date.parse('2027-01-18T23:00:00Z'));
    expect(evening[0]).toMatchObject({ entityId: '2027-01-20', title: 'Training day' });
    // At the gym already.
    const going = trainingReminders(on(overviewFixture(), '2027-01-18'), choice, morning, true);
    expect(going[0]!.entityId).toBe('2027-01-20');
  });
  it('without names nobody can read what it is about', () => {
    const text = JSON.stringify(
      plan(overviewFixture(), { names: false }).map(({ title, body, privateBody }) => [
        title,
        body,
        privateBody,
      ]),
    );
    expect(text).not.toMatch(/body|train|workout/i);
  });
});

describe('the week', () => {
  const before = workoutFixture('2027-01-11', { entries: [entryFixture([12, 12, 10], 40_000)] });
  const now = workoutFixture('2027-01-18', {
    entries: [
      entryFixture([10, 10, 10], 42_500),
      entryFixture([12, 12], 20_000, { exercise_key: 'new_one', exercise_name: 'New one' }),
    ],
  });
  const overview = overviewFixture({ recent_workouts: [now, before] });
  it('says what went up, compared with the last time before this week', () => {
    const report = weekReport(overview, on(overview, '2027-01-19'), '2027-01-19');
    expect(report).toMatchObject({ from: '2027-01-18', to: '2027-01-24', going: true, done: 1 });
    expect(report.up.map((item) => item.key)).toEqual(['bench_press']);
    expect(report.sets).toBe(5);
    expect(report.headline).toBe('1 exercise went up');
  });
  it('missed days are facts, not a grade; an answered one is not missed', () => {
    const at = on(overview, '2027-01-23');
    expect(weekReport(overview, at, '2027-01-23').text).toMatch(
      /^Wednesday and Friday have no workout\. I don’t know why/,
    );
    const answered = {
      ...overview,
      day_choices: [choiceFixture('2027-01-22', 'moved', { decided_at: '2027-01-23T15:00:00Z' })],
    };
    expect(weekReport(answered, on(answered, '2027-01-23'), '2027-01-23').text).toMatch(
      /^Wednesday has no workout/,
    );
  });
  it('first numbers, the same level and a quiet week each have true words', () => {
    const last = weekReport(overview, on(overview, '2027-01-19'), '2027-01-12');
    expect(last).toMatchObject({ going: false, headline: 'I know your starting numbers now' });
    const same = overviewFixture({
      recent_workouts: [workoutFixture('2027-01-18'), workoutFixture('2027-01-11')],
    });
    expect(weekReport(same, on(same, '2027-01-19'), '2027-01-19').headline).toBe(
      'You kept your level',
    );
    const quiet = overviewFixture();
    const report = weekReport(quiet, on(quiet, '2027-01-18'), '2027-01-18');
    expect(report).toMatchObject({ headline: 'A quiet week', sets: 0, workouts: [] });
    expect(report.text).not.toBe('');
  });
  it('goes back only as far as the phone really knows', () => {
    expect(firstWeek(overview, '2027-01-19')).toBe('2027-01-11');
    // There is more on the server, so the oldest week may be cut off.
    expect(firstWeek({ ...overview, has_more_workouts: true }, '2027-01-19')).toBe('2027-01-18');
    expect(firstWeek(overviewFixture(), '2027-01-19')).toBe('2027-01-18');
    const long = overviewFixture({ recent_workouts: [workoutFixture('2026-01-05')] });
    expect(firstWeek(long, '2027-01-19')).toBe('2026-11-16');
  });
});
