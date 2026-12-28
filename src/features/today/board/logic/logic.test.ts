import { TODAY, at, boardFixture, doneAt, task } from '../testFixtures';
import { requireTodayBoard } from '../../validation';
import { changeBoard } from './change';
import { coach, type CoachFacts } from './coach';
import { momentOf, openInOrder } from './day';
import { proposalFor } from './different';
import { isUnknown, sunRays, tasksPart, trainingPart, waterPart } from './sun';

const facts = (clock: string, over: Partial<CoachFacts> = {}): CoachFacts => {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return {
    now: new Date(at(clock)),
    minutes: hour * 60 + minute,
    items: [],
    firstDay: false,
    canPlanTraining: false,
    waiting: () => false,
    done: 0,
    total: 0,
    can: { create: true, update: true, complete: true, say: false },
    ...over,
  };
};
const labels = (words: ReturnType<typeof coach>) => words.buttons.map((button) => button.label);

describe('coach', () => {
  const report = task('Send the report', { is_priority: true });
  const mom = task('Call mom', { scheduled_start_at: at('20:00') });
  const milk = task('Buy milk');

  it('welcomes a new person and guesses nothing', () => {
    const words = coach(facts('08:00', { firstDay: true, canPlanTraining: true }));
    expect(words.title).toBe('What do you want help with first?');
    expect(labels(words)).toEqual(['My training', 'Just my day']);
  });
  it('puts a thing with a time before a priority, from 10 minutes before', () => {
    const items = [report, mom];
    expect(coach(facts('19:49', { items })).about).toBe(report.id);
    expect(coach(facts('19:50', { items })).about).toBe(mom.id);
  });
  it('then a priority, and says when the next timed thing is', () => {
    const words = coach(facts('09:00', { items: [mom, milk, report] }));
    expect(words.title).toBe('Send the report first');
    expect(words.text).toBe(
      'It is your only priority. After that, nothing has a time until 8:00\u202fPM.'.replace(
        '\u202f',
        words.text.includes('\u202f') ? '\u202f' : ' ',
      ),
    );
    expect(labels(words)).toEqual(['Done', 'Not now']);
  });
  it('never pushes a priority whose time is still ahead', () => {
    const later = task('Talk', { is_priority: true, scheduled_start_at: at('18:00') });
    expect(coach(facts('09:00', { items: [later, milk] })).about).toBe(milk.id);
  });
  it('late in the day it offers tomorrow for what is left', () => {
    expect(labels(coach(facts('17:30', { items: [report] })))).toEqual(['Done', 'Tomorrow']);
  });
  it('a missed time is said kindly, and comes after a priority', () => {
    const missed = task('Email', { scheduled_start_at: at('09:00') });
    expect(coach(facts('12:00', { items: [missed, report] })).about).toBe(report.id);
    const words = coach(facts('12:00', { items: [missed, milk] }));
    expect(words).toMatchObject({ about: missed.id, label: 'Still open' });
    expect(words.text).toContain('That’s okay');
  });
  it('asks for water only when nothing else waits and it is behind', () => {
    const water = { count: 1, goal: 8 };
    expect(coach(facts('14:00', { items: [milk], water })).about).toBe(milk.id);
    expect(coach(facts('14:00', { items: [mom], water })).about).toBe('water');
    expect(coach(facts('14:00', { items: [mom], water: { count: 6, goal: 8 } })).label).toBe(
      'Free',
    );
    expect(
      coach(facts('21:00', { items: [milk], water, waiting: () => true })).about,
    ).toBeUndefined();
  });
  it('"not now" is respected, and it says it will come back', () => {
    const words = coach(facts('10:00', { items: [milk, mom], waiting: (id) => id === milk.id }));
    expect(words.title).toMatch(/^You’re free until 8:00/);
    expect(words.text).toContain('I ask again about one thing later.');
    expect(words.calm).toBe(true);
  });
  it('closes the day without blame', () => {
    const items = [task('A', { completed_at: doneAt }), milk];
    const words = coach(facts('21:00', { items, waiting: () => true, done: 1, total: 2 }));
    expect(words).toMatchObject({ title: 'You did something good today', calm: true });
    expect(words.text).toBe('1 of 2 done. What is not done waits for you. No rush.');
    expect(labels(words)).toEqual(['See tomorrow']);
    const all = coach(facts('21:00', { items: [items[0]!], done: 1, total: 1 }));
    expect(all.title).toBe('That was a full day');
  });
  it('an empty day is open; a training day names the workout', () => {
    expect(labels(coach(facts('09:00')))).toEqual(['Type it']);
    const say = facts('09:00');
    expect(labels(coach({ ...say, can: { ...say.can, say: true } }))).toEqual([
      'Say it',
      'Type it',
    ]);
    const training = { name: 'Upper body', line: '4 exercises, about 30 min' };
    expect(coach(facts('09:00', { training }))).toMatchObject({
      title: 'Upper body',
      text: training.line,
    });
  });
  it('offers nothing the account may not do', () => {
    const can = { create: false, update: false, complete: false, say: false };
    expect(labels(coach(facts('09:00', { items: [milk], can })))).toEqual(['Not now']);
    expect(labels(coach(facts('17:30', { items: [report], can })))).toEqual(['Not now']);
    expect(labels(coach(facts('09:00', { can })))).toEqual([]);
  });
  it('always has a reason', () => {
    for (const clock of ['00:30', '06:00', '12:00', '17:30', '23:30'])
      for (const items of [[], [milk], [report, mom], [task('x', { completed_at: doneAt })]])
        expect(coach(facts(clock, { items, total: items.length })).why.length).toBeGreaterThan(20);
  });
});

describe('a day', () => {
  it('knows ahead, now, passed and any time', () => {
    const lunch = task('Lunch', {
      scheduled_start_at: at('12:00'),
      scheduled_end_at: at('14:00'),
    });
    const moment = (clock: string) => momentOf(lunch, Date.parse(at(clock)));
    expect(['11:49', '11:50', '13:59', '14:00'].map(moment)).toEqual([
      'ahead',
      'now',
      'now',
      'passed',
    ]);
    expect(momentOf(task('Any'), 0)).toBe('anytime');
  });
  it('orders times first, then priorities, then the rest', () => {
    const list = [
      task('rest'),
      task('priority', { is_priority: true }),
      task('late', { scheduled_start_at: at('20:00') }),
      task('done', { completed_at: doneAt }),
      task('early', { scheduled_start_at: at('08:00') }),
    ];
    expect(openInOrder(list).map((item) => item.title)).toEqual([
      'early',
      'late',
      'priority',
      'rest',
    ]);
  });
});

describe('changing the board', () => {
  const one = task('One');
  const old = task('Old', { scheduled_for_date: '2027-01-15' });
  const board = boardFixture([one, task('Two')], [old]);
  const last = (b: typeof board) => b.days.at(-1);

  it('counts a completion once, however often it is applied', () => {
    const put = { type: 'put' as const, item: { ...one, completed_at: doneAt } };
    const next = changeBoard(changeBoard(board, put), put);
    expect(next).toMatchObject({ item_count: 2, completed_count: 1 });
    expect(last(next)).toMatchObject({ item_count: 2, completed_count: 1 });
    expect(changeBoard(next, { type: 'put', item: one })).toMatchObject({ completed_count: 0 });
  });
  it('moves an old task into today, and today’s to another day', () => {
    const today = changeBoard(board, { type: 'put', item: { ...old, scheduled_for_date: TODAY } });
    expect(today).toMatchObject({ item_count: 3, earlier_count: 0, earlier: [] });
    expect(today.days[3]).toMatchObject({ local_date: '2027-01-15', item_count: 0 });
    const away = changeBoard(board, {
      type: 'put',
      item: { ...one, scheduled_for_date: '2027-01-19' },
    });
    expect(away).toMatchObject({ item_count: 1, earlier_count: 1 });
  });
  it('forgets a deleted task everywhere', () => {
    expect(changeBoard(board, { type: 'gone', id: old.id })).toMatchObject({ earlier_count: 0 });
    expect(changeBoard(board, { type: 'gone', id: one.id })).toMatchObject({ item_count: 1 });
    expect(changeBoard(board, { type: 'gone', id: 'unknown' })).toEqual(board);
  });
});

describe('something different today', () => {
  const now = new Date(at('14:02'));
  const items = [
    task('Priority', { is_priority: true }),
    task('Any time'),
    task('Meeting', { scheduled_start_at: at('16:00'), scheduled_end_at: at('16:30') }),
    task('Done', { completed_at: doneAt }),
  ];
  const titles = (kind: 'short' | 'tired' | 'busy') =>
    proposalFor(kind, items, now, TODAY).moves.map((move) => move.item.title);

  it('proposes only what may move', () => {
    expect(titles('tired')).toEqual(['Any time']);
    expect(titles('busy')).toEqual(['Priority', 'Any time']);
    expect(proposalFor('busy', items, now, TODAY).moves[0]).toMatchObject({
      date: '2027-01-19',
      start: null,
      end: null,
    });
  });
  it('10 minutes: the next timed thing can start now and keeps its length', () => {
    expect(proposalFor('short', items, now, TODAY).moves[0]).toMatchObject({
      date: TODAY,
      start: at('14:05'),
      end: at('14:35'),
    });
  });
  it('says so when there is nothing to move', () => {
    for (const kind of ['short', 'tired', 'busy'] as const)
      expect(proposalFor(kind, [], now, TODAY).moves).toEqual([]);
  });
});

describe('the sun', () => {
  it('has one ray for every real thing', () => {
    const { rays } = sunRays([tasksPart(4, 2), waterPart(3, 8)], 50, 90);
    expect(rays).toHaveLength(12);
    expect(rays.filter((ray) => ray.fill === 1)).toHaveLength(5);
  });
  it('a very full day shares the rays but keeps its share', () => {
    const { rays } = sunRays([tasksPart(64, 32)], 50, 90);
    expect(rays).toHaveLength(16);
    expect(rays.reduce((sum, ray) => sum + ray.fill, 0)).toBe(8);
  });
  it('draws nothing for an empty day and stays inside its box', () => {
    expect(sunRays([], 50, 90).rays).toEqual([]);
    const { rays, width } = sunRays([tasksPart(1, 1), trainingPart('Upper body', 4)], 48, 93);
    for (const ray of rays)
      for (const value of [ray.to.x, ray.to.y]) {
        expect(value - width / 2).toBeGreaterThanOrEqual(0);
        expect(value + width / 2).toBeLessThanOrEqual(200);
      }
  });
  it('an unknown day is not a zero', () => {
    const day = (parts: Parameters<typeof sunRays>[0]) => ({ date: TODAY, parts: [...parts] });
    expect(isUnknown(day([tasksPart(0, 0), waterPart(0, 8)]))).toBe(true);
    expect(isUnknown(day([tasksPart(3, 0), waterPart(0, 8)]))).toBe(false);
    expect(isUnknown(day([tasksPart(0, 0), waterPart(1, 8)]))).toBe(false);
  });
});

describe('the board answer is checked before it is shown', () => {
  const board = boardFixture([task('One')], [task('Old', { scheduled_for_date: '2027-01-15' })]);
  it('accepts a true one', () =>
    expect(requireTodayBoard(board, 'America/New_York')).toEqual(board));
  it.each([
    ['another timezone', { timezone: 'UTC' }],
    ['six days', { days: board.days.slice(1) }],
    ['more done than there is', { completed_count: 2 }],
    ['fewer counted than listed', { item_count: 0 }],
    ['an item of another day', { items: [task('x', { scheduled_for_date: '2027-01-19' })] }],
    ['a finished old item', { earlier: [{ ...board.earlier[0]!, completed_at: doneAt }] }],
    ['an unknown field', { extra: true }],
  ])('refuses %s', (_name, over) =>
    expect(() => requireTodayBoard({ ...board, ...over }, 'America/New_York')).toThrow(),
  );
});
