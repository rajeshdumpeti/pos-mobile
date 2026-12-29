import type { PlanItem } from '@/features/today/types';
import { addDays } from '@/features/workout/logic/dates';
import type { ReviewTask, ReviewWeek } from './types';

/** Made-up data. The week of Monday, January 18, 2027 in New York. */
export const ZONE = 'America/New_York';
export const MONDAY = '2027-01-18';
export const SUNDAY = '2027-01-24';
let count = 0;
const uuid = () => {
  count += 1;
  return `00000000-0000-4000-8000-${String(count).padStart(12, '0')}`;
};
/** `done` is New York wall time, for example "2027-01-18T09:30". */
export function task(
  title: string,
  day: string,
  done?: string,
  changes: Partial<PlanItem> = {},
  path: string[] = [],
): ReviewTask {
  return {
    item: {
      id: uuid(),
      title,
      scheduled_for_date: day,
      timezone: ZONE,
      scheduled_start_at: null,
      scheduled_end_at: null,
      is_priority: false,
      completed_at: done ? new Date(`${done}:00-05:00`).toISOString() : null,
      created_at: `${addDays(MONDAY, 0)}T05:30:00Z`,
      updated_at: `${addDays(MONDAY, 0)}T05:30:00Z`,
      version: 1,
      ...changes,
    },
    path,
  };
}
export const answersFixture = (changes: Partial<NonNullable<ReviewWeek['review']>> = {}) => ({
  proud: null,
  reason: null,
  note: null,
  observation: null,
  change: null,
  reviewed_at: null,
  ...changes,
});
/** Thirteen finished things, nine of them before noon, and one that kept moving. */
export function fullTasks(): ReviewTask[] {
  return [
    ...['18', '18', '19', '19', '20', '21', '22', '23', '24'].map((day, index) =>
      task(`Morning ${index + 1}`, `2027-01-${day}`, `2027-01-${day}T0${8 + (index % 2)}:30`),
    ),
    ...['18', '20', '21', '22'].map((day, index) =>
      task(`Later ${index + 1}`, `2027-01-${day}`, `2027-01-${day}T18:10`),
    ),
    task('Fix the shelf', '2027-01-19'),
    task('Call the bank', '2027-01-23', undefined, {}, [
      '2027-01-18',
      '2027-01-20',
      '2027-01-21',
      '2027-01-23',
    ]),
  ];
}
export function weekFixture(changes: Partial<ReviewWeek> = {}): ReviewWeek {
  const tasks = changes.tasks ?? fullTasks();
  const start = changes.week_start ?? MONDAY;
  return {
    contract_version: '1.0',
    local_date: SUNDAY,
    week_start: start,
    week_end: addDays(start, 6),
    has_earlier: true,
    task_count: tasks.length,
    water: {
      glass_count: 8,
      days: [
        { local_date: '2027-01-18', filled_count: 8 },
        { local_date: '2027-01-19', filled_count: 6 },
        { local_date: '2027-01-21', filled_count: 7 },
      ],
    },
    focus: {
      days: [
        { local_date: '2027-01-18', focused_seconds: 1500, round_count: 1 },
        { local_date: '2027-01-20', focused_seconds: 6300, round_count: 2 },
      ],
      top: { title: 'Prepare the slides', focused_seconds: 6300 },
    },
    coming_days: Array.from({ length: 7 }, (_, index) => ({
      local_date: addDays(SUNDAY, index + 1),
      busy: [],
    })),
    days: [],
    review: null,
    before: { review: answersFixture({ reviewed_at: '2027-01-17T20:00:00Z' }), change_item: null },
    left_out: [],
    ...changes,
    tasks,
  };
}
