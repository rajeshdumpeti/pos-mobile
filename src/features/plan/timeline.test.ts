import { wallTimeCandidates } from '@/features/today/presentation';
import { toGap } from './freeTime';
import type { PlanListRow } from './planList';
import {
  TIMELINE_CARD_MAX,
  TIMELINE_CARD_MIN,
  buildTimeline,
  cardHeight,
  taskMinutes,
} from './timeline';

const NY = 'America/New_York';
const ms = (clock: string) => Date.parse(wallTimeCandidates('2026-12-23', clock, NY)[0]!);
const row = (key: string, from: string, to?: string): PlanListRow => ({
  key,
  item: {
    plan_item_id: key,
    title: key,
    scheduled_start_at: wallTimeCandidates('2026-12-23', from, NY)[0]!,
    scheduled_end_at: to ? wallTimeCandidates('2026-12-23', to, NY)[0]! : null,
    timezone: NY,
    completed_at: null,
    action: 'plan_item.view',
  },
  priority: false,
  start: wallTimeCandidates('2026-12-23', from, NY)[0]!,
  zone: NY,
});
const gap = (from: string, to: string) => toGap(ms(from), ms(to), NY);
const shape = (entries: ReturnType<typeof buildTimeline>) =>
  entries.map((entry) =>
    entry.kind === 'task' ? entry.row.key : `gap ${entry.gap.start.slice(11, 16)}`,
  );

describe('timeline', () => {
  it('puts each gap between the tasks around it', () => {
    const entries = buildTimeline(
      [row('a', '09:00', '10:00'), row('b', '12:00', '13:00')],
      [gap('08:00', '09:00'), gap('10:00', '12:00'), gap('13:00', '22:00')],
    );
    expect(shape(entries)).toEqual(['gap 08:00', 'a', 'gap 10:00', 'b', 'gap 13:00']);
  });

  it('overlapping tasks are listed one after another in start order', () => {
    const entries = buildTimeline(
      [row('late', '10:30', '12:00'), row('early', '10:00', '11:00')],
      [],
    );
    expect(shape(entries)).toEqual(['early', 'late']);
  });

  it('tasks with no gaps (not loaded, past date) are just the tasks', () => {
    expect(shape(buildTimeline([row('a', '09:00')], []))).toEqual(['a']);
  });

  it('a task outside the day window stays in the list', () => {
    const entries = buildTimeline(
      [row('early', '06:00', '07:00'), row('late', '23:00')],
      [gap('08:00', '22:00')],
    );
    expect(shape(entries)).toEqual(['early', 'gap 08:00', 'late']);
  });

  it('measures a task by its end, or 30 minutes without one', () => {
    expect(taskMinutes(row('a', '09:00', '10:30'))).toBe(90);
    expect(taskMinutes(row('a', '09:00'))).toBe(30);
  });

  it('card height: 66 under an hour, then a little taller, never over 96', () => {
    expect(cardHeight(30)).toBe(TIMELINE_CARD_MIN);
    expect(cardHeight(59)).toBe(66);
    expect(cardHeight(60)).toBe(72);
    expect(cardHeight(90)).toBe(84);
    expect(cardHeight(120)).toBe(TIMELINE_CARD_MAX);
    expect(cardHeight(600)).toBe(96);
  });
});
