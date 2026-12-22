import { hideSection, smartStack, winsFold } from './smartStack';
import { todayFixture } from './testFixtures';
import type { PlanSummary } from './types';

const summary = (n: number, over: Partial<PlanSummary> = {}): PlanSummary => ({
  plan_item_id: `20000000-0000-4000-8000-00000000000${n}`,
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

function day(upNext: number[], priorities: number[]) {
  const data = todayFixture();
  data.up_next = {
    state: upNext.length ? 'available' : 'empty',
    action: 'plan_item.create',
    hidden_count: 0,
    items: upNext.map((n) => ({ label: 'NEXT', item: summary(n) })),
  };
  data.top_priorities = {
    state: priorities.length ? 'available' : 'empty',
    action: 'plan_item.create',
    items: priorities.map((n) => summary(n)),
  };
  return data;
}

describe('smartStack', () => {
  test('a task in both lists stays in Up Next only, and is marked priority', () => {
    const stack = smartStack(day([1, 2], [2, 3]));
    expect(stack.priorities.map((item) => item.title)).toEqual(['Task 3']);
    expect([...stack.priorityIds]).toEqual([
      '20000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000003',
    ]);
  });
  test('priorities that Up Next does not show are untouched', () => {
    expect(smartStack(day([1], [2, 3])).priorities).toHaveLength(2);
  });
  test('every priority already in Up Next leaves Top Priorities empty', () => {
    expect(smartStack(day([1, 2, 3], [1, 2, 3])).priorities).toEqual([]);
  });
  test('no priorities, nothing starred', () => {
    const stack = smartStack(day([1, 2], []));
    expect(stack.priorities).toEqual([]);
    expect(stack.priorityIds.size).toBe(0);
  });
  test('the backend hidden count is never touched', () => {
    const data = day([1, 2, 3, 4], [1, 5]);
    data.up_next.hidden_count = 2;
    smartStack(data);
    expect(data.up_next.hidden_count).toBe(2);
    expect(data.up_next.items).toHaveLength(4);
  });
});

describe('hideSection and winsFold', () => {
  test('empty sections hide, sections that carry a state message stay', () => {
    expect(hideSection('empty', 0)).toBe(true);
    expect(hideSection('available', 0)).toBe(true);
    for (const state of ['error', 'partial', 'stale', 'unavailable', 'no_data'] as const)
      expect(hideSection(state, 0)).toBe(false);
    expect(hideSection('available', 1)).toBe(false);
  });
  test('wins fold from two items up', () => {
    expect([0, 1, 2, 3].map(winsFold)).toEqual([false, false, true, true]);
  });
});
