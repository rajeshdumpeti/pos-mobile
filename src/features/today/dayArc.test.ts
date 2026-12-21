import { dayArcItems } from './dayArc';
import { minutesInZone } from './time';
import { todayFixture } from './testFixtures';
import type { PlanSummary } from './types';

const summary = (id: string, over: Partial<PlanSummary> = {}): PlanSummary =>
  ({
    plan_item_id: id,
    title: id,
    scheduled_start_at: null,
    scheduled_end_at: null,
    completed_at: null,
    timezone: 'America/New_York',
    ...over,
  }) as PlanSummary;

test('minutesInZone reads the wall clock in the given zone, midnight as 0', () => {
  expect(minutesInZone('2026-10-02T17:30:00Z', 'America/New_York')).toBe(13 * 60 + 30);
  expect(minutesInZone('2026-10-02T04:00:00Z', 'America/New_York')).toBe(0);
  expect(minutesInZone(new Date('2026-10-02T17:30:00Z'), 'UTC')).toBe(17 * 60 + 30);
});

test('arc dots: timed items once each; done, priority, upcoming; untimed left out', () => {
  const data = todayFixture();
  const timed = summary('a', { scheduled_start_at: '2026-10-02T14:00:00Z' });
  const priority = summary('b', { scheduled_start_at: '2026-10-02T18:00:00Z' });
  const done = summary('c', {
    scheduled_start_at: '2026-10-02T12:00:00Z',
    completed_at: '2026-10-02T12:30:00Z',
  });
  data.up_next = {
    state: 'available',
    action: 'plan_item.create',
    items: [{ label: 'NEXT', item: timed }],
  } as typeof data.up_next;
  data.top_priorities = {
    state: 'available',
    action: 'plan_item.create',
    items: [priority, summary('untimed')],
  } as typeof data.top_priorities;
  data.wins = {
    state: 'available',
    action: 'plan_item.create',
    items: [done],
  } as typeof data.wins;
  expect(dayArcItems(data).map((dot) => dot.state)).toEqual(['upcoming', 'priority', 'done']);
});
