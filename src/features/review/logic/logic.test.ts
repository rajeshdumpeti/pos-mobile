import { overviewFixture, planFixture, workoutFixture } from '@/features/workout/testFixtures';
import { buildSchedule } from '@/features/workout/logic/schedule';
import { MONDAY, SUNDAY, ZONE, answersFixture, task, weekFixture } from '../testFixtures';
import type { ReviewWeek } from '../types';
import {
  bestTime,
  goodSlot,
  ideas,
  observe,
  slotAt,
  waterAndTraining,
  wins,
  type Idea,
} from './coach';
import { countFinished, factsOf, isQuiet, knownDays } from './facts';
import { weekLine } from './line';
import { hoursAndMinutes } from './words';

const facts = (
  changes: Partial<ReviewWeek> = {},
  workout?: Parameters<typeof factsOf>[2]['workout'],
) => factsOf(weekFixture(changes), ZONE, { showWater: true, showFocus: true, workout });
const trained = (...days: string[]) => {
  const overview = overviewFixture({
    plan: planFixture(),
    recent_workouts: days.map((day) => workoutFixture(day)).reverse(),
  });
  return { overview, schedule: buildSchedule(overview, SUNDAY, ZONE) };
};

describe('the facts of a week', () => {
  it('counts what was finished in the week, on the phone’s own days', () => {
    const late = task('Late', SUNDAY, '2027-01-24T23:30');
    const before = task('Done ahead', '2027-01-20', '2027-01-17T12:00');
    const found = facts({ tasks: [late, before] });
    expect(found.finished.map((one) => [one.item.title, one.date])).toEqual([['Late', SUNDAY]]);
    // Finished earlier: not a win of this week, and not open either.
    expect(found.open).toEqual([]);
  });

  it('never turns a day without a log into zero', () => {
    const { water } = facts({ local_date: '2027-01-21' });
    expect(water!.days.map((day) => day.count)).toEqual([8, 6, undefined, 7, null, null, null]);
    expect([water!.total, water!.logged]).toEqual([21, 3]);
  });

  it('leaves a part out when it is off or hidden', () => {
    const none = factsOf(weekFixture({ focus: null }), ZONE, { showWater: false, showFocus: true });
    expect([none.water, none.focus, none.training]).toEqual([undefined, undefined, undefined]);
  });

  it('calls something stuck only after two moves, and not when it was finished', () => {
    const path = ['2027-01-18', '2027-01-20', '2027-01-21'];
    const found = facts({
      tasks: [
        task('Once', '2027-01-20', undefined, {}, path.slice(0, 2)),
        task('Twice', '2027-01-21', undefined, {}, path),
        task('Got done', '2027-01-21', '2027-01-21T10:00', {}, path),
      ],
    });
    expect(found.putOff.map((one) => [one.item.title, one.moves])).toEqual([['Twice', 2]]);
  });

  it('is still going until Sunday', () => {
    expect(facts({ local_date: '2027-01-23' }).going).toBe(true);
    expect(facts().going).toBe(false);
  });

  it('knows a quiet week', () => {
    const quiet = facts({
      tasks: [task('One', MONDAY, '2027-01-18T09:00')],
      water: null,
      focus: null,
    });
    expect([isQuiet(quiet), knownDays(quiet), countFinished(quiet)]).toEqual([true, 1, 1]);
    expect(isQuiet(facts())).toBe(false);
  });
});

describe('what the coach notices', () => {
  it('needs ten finished things and a clear part of the day', () => {
    expect(bestTime(facts())).toMatchObject({ part: 'morning', count: 9, of: 13 });
    expect(bestTime(facts())!.line).toBe('9 of 13 before noon');
    const nine = weekFixture().tasks.slice(0, 9);
    expect(bestTime(facts({ tasks: nine }))).toBeUndefined();
    const mixed = Array.from({ length: 12 }, (_, index) =>
      task(`T${index}`, MONDAY, `2027-01-18T${['09', '14', '19'][index % 3]}:00`),
    );
    expect(bestTime(facts({ tasks: mixed }))).toBeUndefined();
    const evening = mixed.map((one, index) => task(`E${index}`, MONDAY, '2027-01-18T19:00'));
    expect(bestTime(facts({ tasks: evening }))?.part).toBe('evening');
  });

  it('compares water only with three days on each side', () => {
    const days = [8, 5, 7, 4, 8, 5].map((filled_count, index) => ({
      local_date: `2027-01-${18 + index}`,
      filled_count,
    }));
    const water = { glass_count: 8, days };
    expect(
      waterAndTraining(facts({ water }, trained('2027-01-18', '2027-01-20', '2027-01-22'))),
    ).toEqual({ training: 8, other: 5 });
    expect(waterAndTraining(facts({ water }, trained('2027-01-18', '2027-01-20')))).toBeUndefined();
    expect(waterAndTraining(facts({ water }))).toBeUndefined();
  });

  it('does not repeat last week and respects “not right”', () => {
    expect(observe(facts(), { leftOut: [] }).said?.code).toBe('morning');
    expect(observe(facts(), { leftOut: [], lastWeek: 'morning' })).toEqual({});
    expect(observe(facts(), { leftOut: ['morning'] })).toEqual({ leftOut: 'morning' });
  });
});

describe('what stood out', () => {
  it('starts with last week’s change and something that waited long', () => {
    const planned = task('Call the dentist', MONDAY, '2027-01-18T09:00');
    const waited = task('Send the report', MONDAY, '2027-01-18T10:00', {
      created_at: '2027-01-09T15:00:00Z',
    });
    const found = wins(facts({ tasks: [waited, planned] }), 'kg', planned.item.id);
    expect(found.map((win) => [win.title, win.line])).toEqual([
      ['Call the dentist', 'Done. That was your change for this week'],
      ['Send the report', 'Done, after waiting 9 days'],
      ['2 h 10 min of focus', 'Most of it on “Prepare the slides”'],
    ]);
  });
  it('still finds something when nothing special happened', () => {
    const plain = facts({ tasks: [task('A', MONDAY, '2027-01-18T09:00')], focus: null });
    expect(wins(plain, 'kg').map((win) => win.title)).toEqual(['A']);
    expect(wins(facts({ tasks: [], focus: null }), 'kg')).toEqual([]);
  });
});

describe('one change for next week', () => {
  const find = (all: Idea[]) =>
    all.map((idea) => (idea.type === 'move' ? `move ${idea.minutes ?? ''}`.trim() : idea.type));
  const { coming_days: coming } = weekFixture();

  it('follows the reason', () => {
    const order = (reason?: Parameters<typeof ideas>[1]['reason']) =>
      find(ideas(facts(), { coming, reason, leftOut: [] }));
    expect(order()).toEqual(['move', 'new', 'move 5', 'let_go', 'own']);
    expect(order('how_to_start')[0]).toBe('new');
    expect(order('no_energy')[0]).toBe('move 5');
    expect(order('not_important')[0]).toBe('let_go');
  });

  it('takes the first free day at the good time and says why', () => {
    const best = bestTime(facts());
    expect(goodSlot(coming, best, ZONE)).toEqual({
      slot: { date: '2027-01-25', start: '2027-01-25T09:30:00-05:00' },
      why: 'Morning is your time, and Monday is free.',
    });
    const busy = coming.map((day, index) =>
      index === 0 ? { ...day, busy: [{ start_at: '2027-01-25T14:45:00Z', end_at: null }] } : day,
    );
    expect(goodSlot(busy, best, ZONE).slot.date).toBe('2027-01-26');
    // Free at that time, but not the whole morning: it says only what is true.
    const partly = [{ ...coming[0]!, busy: [{ start_at: '2027-01-25T13:00:00Z', end_at: null }] }];
    expect(goodSlot(partly, best, ZONE).why).toBe('Monday, 9:30 AM is free.');
  });

  it('gives only a day when the whole week is full', () => {
    const full = coming.map((day) => ({
      ...day,
      busy: [{ start_at: `${day.local_date}T12:00:00Z`, end_at: `${day.local_date}T23:00:00Z` }],
    }));
    expect(goodSlot(full, undefined, ZONE).slot).toEqual({ date: '2027-01-25', start: null });
  });

  it('does not use an observation that was called wrong', () => {
    const [first] = ideas(facts(), { coming, leftOut: ['morning'] });
    expect(first).toMatchObject({ why: 'Monday morning is free.' });
  });

  it('asks the person when there is nothing to suggest', () => {
    expect(find(ideas(facts({ tasks: [] }), { coming, leftOut: [] }))).toEqual(['own']);
  });

  it('has no time when the clocks change over it', () => {
    expect(slotAt('2027-03-14', '02:30', ZONE)).toEqual({ date: '2027-03-14', start: null });
  });
});

describe('the coach in one line', () => {
  const line = (changes: Partial<ReviewWeek> = {}, last = false) =>
    weekLine(facts(changes), weekFixture(changes), last);
  it.each([
    ['on Sunday', {}, 'Your week is ready', 'see'],
    ['during the week', { local_date: '2027-01-20' }, 'So far this week', undefined],
    [
      'on the first day',
      { local_date: MONDAY, tasks: [], water: null, focus: null, has_earlier: false },
      'Welcome',
      undefined,
    ],
    ['in a quiet week', { tasks: [], water: null, focus: null }, 'A quiet week', 'plan'],
    ['long ago', { local_date: '2027-02-10' }, 'Week of Jan 18', undefined],
    [
      'when it was let go',
      {
        review: answersFixture({
          reviewed_at: '2027-01-24T20:00:00Z',
          change: { kind: 'let_go', title: 'Call the bank', plan_item_id: null },
        }),
      },
      'Decided',
      undefined,
    ],
    [
      'without a change',
      {
        review: answersFixture({
          reviewed_at: '2027-01-24T20:00:00Z',
          change: { kind: 'none', title: null, plan_item_id: null },
        }),
      },
      'Reviewed',
      'see',
    ],
  ] as [string, Partial<ReviewWeek>, string, string | undefined][])(
    'fits %s',
    (_name, changes, small, action) => {
      const found = line(changes);
      expect([found.small, found.button?.action]).toEqual([small, action]);
    },
  );
  it('offers last week when it still waits', () => {
    expect(line({ local_date: '2027-01-19' }, true).button?.action).toBe('see_last');
  });
  it('says when last week’s change worked out', () => {
    const done = task('Call the bank', MONDAY, '2027-01-18T09:42');
    const tasks = [done, ...weekFixture().tasks];
    const found = line({ tasks, before: { review: answersFixture(), change_item: done.item } });
    expect([found.small, found.title]).toEqual(['Your change worked out', 'Call the bank: done']);
  });
});

it('says hours and minutes', () => {
  expect([0, 1500, 3600, 7859].map(hoursAndMinutes)).toEqual([
    '0 min',
    '25 min',
    '1 h',
    '2 h 10 min',
  ]);
});
