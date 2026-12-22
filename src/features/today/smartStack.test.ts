import { restOfToday, sectionMessages } from './smartStack';
import { todayFixture } from './testFixtures';
import type { PlanSummary } from './types';

const summary = (n: number, over: Partial<PlanSummary> = {}): PlanSummary => ({
  plan_item_id: `20000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`,
  title: `Task ${n}`,
  scheduled_start_at: null,
  scheduled_end_at: null,
  scheduled_for_date: '2026-10-02',
  timezone: 'America/New_York',
  domain: 'plan_item',
  state: 'incomplete',
  action: 'plan_item.view',
  completed_at: null,
  ...over,
});

function day(opts: {
  upNext?: number[];
  priorities?: number[];
  wins?: number[];
  hidden?: number;
  remaining?: number;
  completed?: number;
}) {
  const data = todayFixture();
  const { upNext = [], priorities = [], wins = [], hidden = 0 } = opts;
  data.up_next = {
    state: upNext.length ? 'available' : 'empty',
    action: 'plan_item.create',
    hidden_count: hidden,
    items: upNext.map((n) => ({ label: n === upNext[0] ? 'NOW' : 'NEXT', item: summary(n) })),
  };
  data.top_priorities = {
    state: priorities.length ? 'available' : 'empty',
    action: 'plan_item.create',
    items: priorities.map((n) => summary(n)),
  };
  data.wins = {
    state: wins.length ? 'available' : 'empty',
    action: 'plan_item.create',
    items: wins.map((n) =>
      summary(n, { state: 'completed', completed_at: '2026-10-02T15:00:00Z' }),
    ),
  };
  data.daily_status = {
    ...data.daily_status,
    state: 'available',
    remaining: opts.remaining ?? 0,
    completed: opts.completed ?? 0,
  };
  return data;
}

describe('restOfToday rows', () => {
  test('Up Next in order, then priorities not already shown, never twice', () => {
    const { rows } = restOfToday(day({ upNext: [1, 2], priorities: [2, 3, 4] }), true);
    expect(rows.map((row) => row.item.title)).toEqual(['Task 1', 'Task 2', 'Task 3', 'Task 4']);
    expect(new Set(rows.map((row) => row.item.plan_item_id)).size).toBe(rows.length);
  });
  test('priority is true for a priority in Up Next and for every extra priority row', () => {
    const { rows } = restOfToday(day({ upNext: [1, 2], priorities: [2, 3] }), true);
    expect(rows.map((row) => row.priority)).toEqual([false, true, true]);
  });
  test('keeps the NOW / NEXT label from Up Next only', () => {
    const { rows } = restOfToday(day({ upNext: [1, 2], priorities: [3] }), true);
    expect(rows.map((row) => row.label)).toEqual(['NOW', 'NEXT', undefined]);
  });
  test('no items gives no rows', () => {
    expect(restOfToday(day({}), true).rows).toEqual([]);
  });
});

describe('restOfToday "+N more"', () => {
  test('uses the backend hidden count when it is larger', () => {
    expect(restOfToday(day({ upNext: [1, 2], hidden: 3, remaining: 4 }), true).more).toBe(3);
  });
  test('uses remaining minus the rows shown when that is larger', () => {
    // 2 rows shown, 6 incomplete left, backend hid 1: 6 - 2 = 4 wins.
    expect(restOfToday(day({ upNext: [1, 2], hidden: 1, remaining: 6 }), true).more).toBe(4);
  });
  test('rows from Top Priorities count as shown', () => {
    expect(restOfToday(day({ upNext: [1], priorities: [2, 3], remaining: 5 }), true).more).toBe(2);
  });
  test('is zero when nothing is left over', () => {
    expect(restOfToday(day({ upNext: [1, 2], remaining: 2 }), true).more).toBe(0);
  });
  test('is zero while loading, failed, offline or stale', () => {
    expect(restOfToday(day({ upNext: [1], hidden: 3, remaining: 9 }), false).more).toBe(0);
  });
  test('ignores remaining when the daily status is not available', () => {
    const data = day({ upNext: [1], hidden: 1, remaining: 9 });
    data.daily_status.state = 'error';
    expect(restOfToday(data, true).more).toBe(1);
  });
});

describe('restOfToday completed count', () => {
  test('is the larger of the daily status and the wins returned', () => {
    expect(restOfToday(day({ wins: [1, 2], completed: 5 }), true).completed).toBe(5);
    expect(restOfToday(day({ wins: [1, 2, 3], completed: 1 }), true).completed).toBe(3);
  });
  test('asks for Plan only when fewer can be listed than the count', () => {
    expect(restOfToday(day({ wins: [1, 2, 3], completed: 5 }), true).moreInPlan).toBe(true);
    expect(restOfToday(day({ wins: [1, 2], completed: 2 }), true).moreInPlan).toBe(false);
  });
  test('is still counted while offline or stale', () => {
    expect(restOfToday(day({ completed: 4 }), false).completed).toBe(4);
  });
});

describe('sectionMessages', () => {
  test('keeps one entry per distinct state that carries a message', () => {
    const data = day({});
    data.up_next.state = 'error';
    data.top_priorities.state = 'error';
    data.wins.state = 'partial';
    expect(sectionMessages(data)).toEqual(['error', 'partial']);
  });
  test('available and empty carry no message', () => {
    expect(sectionMessages(day({ upNext: [1] }))).toEqual([]);
  });
});
