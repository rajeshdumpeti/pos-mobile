import { wallTimeCandidates } from '@/features/today/presentation';
import {
  DAY_END_MINUTE,
  DAY_START_MINUTE,
  DEFAULT_TASK_MINUTES,
  MIN_GAP_MINUTES,
  NOW_ROUND_MINUTES,
  dayWindow,
  freeGaps,
  longestGap,
  type Gap,
  type TimedLike,
} from './freeTime';

const NY = 'America/New_York';
const at = (date: string, clock: string, zone = NY) => wallTimeCandidates(date, clock, zone)[0]!;
const task = (
  date: string,
  from: string,
  to?: string,
  zone = NY,
  completed = false,
): TimedLike => ({
  scheduled_start_at: at(date, from, zone),
  scheduled_end_at: to ? at(date, to, zone) : null,
  completed_at: completed ? at(date, from, zone) : null,
});
const clocks = (gaps: ReturnType<typeof freeGaps>, zone = NY) =>
  gaps.map((gap) =>
    [gap.startMs, gap.endMs].map((ms) =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date(ms)),
    ),
  );
const run = (
  date: string,
  items: TimedLike[],
  relation: 'past' | 'current' | 'future' = 'future',
  now = new Date('2026-12-20T12:00:00Z'),
  zone = NY,
) => freeGaps({ date, zone, relation, now, items });

describe('free time rules', () => {
  it('names its constants', () => {
    expect([DAY_START_MINUTE, DAY_END_MINUTE]).toEqual([480, 1320]);
    expect([DEFAULT_TASK_MINUTES, MIN_GAP_MINUTES, NOW_ROUND_MINUTES]).toEqual([30, 30, 15]);
  });

  it('an empty future day is one gap from 8:00 AM to 10:00 PM', () => {
    expect(clocks(run('2026-12-23', []))).toEqual([['08:00', '22:00']]);
  });

  it('a task with no end time holds 30 minutes', () => {
    expect(clocks(run('2026-12-23', [task('2026-12-23', '09:00')]))).toEqual([
      ['08:00', '09:00'],
      ['09:30', '22:00'],
    ]);
  });

  it('shows gaps of 30 minutes or more only', () => {
    const items = [
      task('2026-12-23', '08:00', '09:00'),
      task('2026-12-23', '09:20', '12:00'),
      task('2026-12-23', '12:30', '22:00'),
    ];
    // 9:00-9:20 is 20 minutes: hidden. 12:00-12:30 is exactly 30: shown.
    expect(clocks(run('2026-12-23', items))).toEqual([['12:00', '12:30']]);
  });

  it('overlapping tasks block their union, in any order', () => {
    const items = [
      task('2026-12-23', '10:00', '12:00'),
      task('2026-12-23', '09:00', '11:00'),
      task('2026-12-23', '10:30', '10:45'),
    ];
    expect(clocks(run('2026-12-23', items))).toEqual([
      ['08:00', '09:00'],
      ['12:00', '22:00'],
    ]);
  });

  it('completed tasks hold no time, and tasks with no start are ignored (all-day)', () => {
    const items: TimedLike[] = [
      task('2026-12-23', '10:00', '12:00', NY, true),
      { scheduled_start_at: null, scheduled_end_at: null, completed_at: null },
    ];
    expect(clocks(run('2026-12-23', items))).toEqual([['08:00', '22:00']]);
  });

  it('tasks outside the window do not create gaps, and one running past midnight blocks only to the day end', () => {
    const items: TimedLike[] = [
      {
        scheduled_start_at: at('2026-12-23', '06:00'),
        scheduled_end_at: at('2026-12-23', '07:00'),
        completed_at: null,
      },
      {
        scheduled_start_at: at('2026-12-23', '20:00'),
        scheduled_end_at: at('2026-12-24', '02:00'),
        completed_at: null,
      },
    ];
    expect(clocks(run('2026-12-23', items))).toEqual([['08:00', '20:00']]);
  });

  it('on today the first gap starts at now rounded up to 15 minutes', () => {
    const now = new Date(at('2026-12-22', '13:02'));
    expect(clocks(run('2026-12-22', [], 'current', now))).toEqual([['13:15', '22:00']]);
    const exact = new Date(at('2026-12-22', '13:15'));
    expect(clocks(run('2026-12-22', [], 'current', exact))).toEqual([['13:15', '22:00']]);
  });

  it('now inside a task: the gap starts when the task ends', () => {
    const now = new Date(at('2026-12-22', '13:10'));
    const items = [task('2026-12-22', '13:00', '14:00')];
    expect(clocks(run('2026-12-22', items, 'current', now))).toEqual([['14:00', '22:00']]);
  });

  it('now before 8:00 AM starts at 8:00; now after 10:00 PM has no gap', () => {
    expect(clocks(run('2026-12-22', [], 'current', new Date(at('2026-12-22', '06:10'))))).toEqual([
      ['08:00', '22:00'],
    ]);
    expect(run('2026-12-22', [], 'current', new Date(at('2026-12-22', '22:05')))).toEqual([]);
  });

  it('a past date has no gaps', () => {
    expect(run('2026-12-20', [], 'past')).toEqual([]);
  });

  it('a future date ignores now', () => {
    const now = new Date(at('2026-12-22', '13:02'));
    expect(clocks(run('2026-12-24', [], 'future', now))).toEqual([['08:00', '22:00']]);
  });

  it('gives starts and ends as offset timestamps in the zone', () => {
    const [gap] = run('2026-12-23', []);
    expect(gap!.start).toBe('2026-12-23T08:00:00-05:00');
    expect(gap!.end).toBe('2026-12-23T22:00:00-05:00');
  });

  it('a spring-forward day: the window is still 8:00 to 22:00 wall time and tasks compare as instants', () => {
    const date = '2026-03-08';
    expect(clocks(run(date, [], 'future', new Date('2026-03-01T12:00:00Z')))).toEqual([
      ['08:00', '22:00'],
    ]);
    const items = [task(date, '10:00', '11:00')];
    expect(clocks(run(date, items, 'future', new Date('2026-03-01T12:00:00Z')))).toEqual([
      ['08:00', '10:00'],
      ['11:00', '22:00'],
    ]);
  });

  it('a fall-back day is handled the same way', () => {
    const date = '2026-11-01';
    const [window] = [dayWindow(date, NY)!];
    // 8:00 EST to 22:00 EST is 14 real hours; the extra hour fell before 8:00.
    expect((window.endMs - window.startMs) / 3600000).toBe(14);
  });

  it('works in other zones, and a task in another zone is compared as an instant', () => {
    const paris = 'Europe/Paris';
    const date = '2026-12-23';
    // 4:00 PM in New York is 10:00 PM in Paris: it is not inside Paris's window.
    const foreign: TimedLike = {
      scheduled_start_at: at(date, '10:00', NY),
      scheduled_end_at: at(date, '11:00', NY),
      completed_at: null,
    };
    // 10:00-11:00 New York is 16:00-17:00 in Paris.
    expect(
      clocks(run(date, [foreign], 'future', new Date('2026-12-20T12:00:00Z'), paris), paris),
    ).toEqual([
      ['08:00', '16:00'],
      ['17:00', '22:00'],
    ]);
    const kolkata = 'Asia/Kolkata';
    expect(
      clocks(run(date, [], 'future', new Date('2026-12-20T12:00:00Z'), kolkata), kolkata),
    ).toEqual([['08:00', '22:00']]);
  });
});

describe('longestGap', () => {
  const gap = (from: number, minutes: number) => ({
    start: '',
    startMs: from,
    endMs: from + minutes * 60_000,
  });
  test('takes the longest, the first of equal ones, and nothing under an hour', () => {
    const [short, long, same] = [gap(0, 45), gap(1, 120), gap(2, 120)] as unknown as Gap[];
    expect(longestGap([short!, long!, same!])).toBe(long);
    expect(longestGap([short!])).toBeUndefined();
    expect(longestGap([])).toBeUndefined();
  });
});
