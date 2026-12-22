import { listsMatchScore, percentWithOneMore, progressLine, splitDay } from './dayProgress';
import type { PlanDayItem } from '@/features/plan/validation';

describe('percentWithOneMore', () => {
  test.each([
    [5, 8, 75],
    [0, 3, 33],
    [1, 3, 67],
    [2, 3, 100],
    // 1.5 / 4 is not a whole number: 3 of 8 -> 4 of 8 is exactly 50, 4 of 8 -> 5 of 8 is 62.5 up to 63.
    [3, 8, 50],
    [4, 8, 63],
    [0, 8, 13],
  ])('%i of %i done becomes %i%% with one more', (done, total, expected) => {
    expect(percentWithOneMore(done, total)).toBe(expected);
  });
});

describe('progressLine', () => {
  test('one more to reach the next percent', () => {
    expect(progressLine(5, 8)).toBe('Finish one more to reach 75%');
  });
  test('everything done', () => {
    expect(progressLine(4, 4)).toBe('Everything planned for today is done.');
  });
  test('nothing planned', () => {
    expect(progressLine(0, 0)).toBe('Nothing planned for today yet.');
  });
});

const item = (id: string, extra: Partial<PlanDayItem> = {}): PlanDayItem =>
  ({
    id,
    title: `Item ${id}`,
    scheduled_for_date: '2026-12-22',
    timezone: 'America/New_York',
    scheduled_start_at: null,
    scheduled_end_at: null,
    is_priority: false,
    completed_at: null,
    created_at: '2026-12-22T10:00:00Z',
    updated_at: '2026-12-22T10:00:00Z',
    version: 1,
    section: 'unscheduled_incomplete',
    timing_state: 'unscheduled',
    action: 'plan_item.view',
    ...extra,
  }) as PlanDayItem;

describe('splitDay', () => {
  test('timed items first by start, then untimed; done items by completion time', () => {
    const { left, done } = splitDay([
      item('a'),
      item('b', { scheduled_start_at: '2026-12-22T20:00:00Z', timing_state: 'upcoming' }),
      item('c', { scheduled_start_at: '2026-12-22T18:00:00Z', timing_state: 'ongoing' }),
      item('d', { completed_at: '2026-12-22T15:00:00Z', timing_state: 'completed' }),
      item('e', { completed_at: '2026-12-22T13:00:00Z', timing_state: 'completed' }),
    ]);
    expect(left.map((row) => row.item.plan_item_id)).toEqual(['c', 'b', 'a']);
    expect(done.map((row) => row.item.plan_item_id)).toEqual(['e', 'd']);
  });
  test('Now for an item that has started, and the priority flag from the item', () => {
    const { left } = splitDay([
      item('a', {
        is_priority: true,
        scheduled_start_at: '2026-12-22T14:00:00Z',
        timing_state: 'past',
      }),
      item('b', { scheduled_start_at: '2026-12-22T22:00:00Z', timing_state: 'upcoming' }),
    ]);
    expect(left.map((row) => [row.label, row.priority])).toEqual([
      ['NOW', true],
      [undefined, false],
    ]);
  });
});

describe('listsMatchScore', () => {
  test('agrees only when done and total both match', () => {
    expect(listsMatchScore({ left: 3, done: 5 }, { numerator: 5, denominator: 8 })).toBe(true);
    expect(listsMatchScore({ left: 2, done: 5 }, { numerator: 5, denominator: 8 })).toBe(false);
    expect(listsMatchScore({ left: 3, done: 4 }, { numerator: 5, denominator: 8 })).toBe(false);
  });
});
