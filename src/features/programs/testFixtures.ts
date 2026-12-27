import type { LoggableDay, PastProgram, Program, ProgramHabit, ProgramsOverview } from './types';

/** Synthetic data for tests and previews. Monday January 18, 2027 is day 17. */
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const programId = uuid(1);

export function habitFixture(n: number, changes: Partial<ProgramHabit> = {}): ProgramHabit {
  return {
    id: uuid(100 + n),
    name: `Habit ${n}`,
    kind: 'other',
    target_kind: 'none',
    unit: null,
    targets: [],
    points: 1,
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    reminder_time: null,
    ...changes,
  };
}
const amount = (value: number, from_week = 1) => ({ from_week, amount: value, time: null });
const time = (value: string) => ({ from_week: 1, amount: null, time: value });

export const habitsFixture = (): ProgramHabit[] => [
  habitFixture(1, {
    name: 'Sleep on time',
    kind: 'sleep',
    points: 2,
    target_kind: 'time',
    targets: [time('23:00')],
  }),
  habitFixture(2, {
    name: 'Workout',
    kind: 'workout',
    points: 2,
    weekdays: [1, 2, 3, 4, 5],
    reminder_time: '17:30',
  }),
  habitFixture(3, {
    name: 'Protein',
    kind: 'food',
    points: 2,
    target_kind: 'amount',
    unit: 'g',
    targets: [amount(120)],
  }),
  habitFixture(4, {
    name: 'Walk',
    kind: 'walk',
    target_kind: 'amount',
    unit: 'min',
    targets: [amount(20), amount(30, 5), amount(40, 10)],
    reminder_time: '07:35',
  }),
  habitFixture(5, {
    name: 'Read',
    kind: 'read',
    target_kind: 'amount',
    unit: 'pages',
    targets: [amount(10)],
  }),
  habitFixture(6, {
    name: 'Meditate',
    kind: 'calm',
    target_kind: 'amount',
    unit: 'min',
    targets: [amount(10)],
  }),
  habitFixture(7, {
    name: 'Phone away',
    kind: 'phone',
    target_kind: 'time',
    targets: [time('22:00')],
  }),
];

export function dayFixture(
  done: readonly number[] = [1, 4, 6],
  changes: Partial<LoggableDay> = {},
): LoggableDay {
  const entries = habitsFixture().map((habit, index) => ({
    habit_id: habit.id,
    points: habit.points,
    is_rest_day: false,
    is_done: done.includes(index + 1) ? true : null,
  }));
  const earned = entries.filter((entry) => entry.is_done);
  return {
    local_date: '2027-01-18',
    is_today: true,
    is_logged: earned.length > 0,
    score: earned.reduce((sum, entry) => sum + entry.points, 0),
    done_count: earned.length,
    habit_count: entries.length,
    entries,
    food_note: null,
    mood: null,
    checked_in_at: null,
    ...changes,
  };
}

const weekDates = (start: number) =>
  Array.from({ length: 7 }, (_, i) => `2027-01-${String(start + i).padStart(2, '0')}`);

export const weekFixture = (): Program['current_week'] => ({
  number: 3,
  start_date: '2027-01-16',
  end_date: '2027-01-22',
  result: 'in_progress',
  average_score: 6.3,
  logged_days: 3,
  required_days: 6,
  days: weekDates(16).map((local_date, index) => ({
    local_date,
    state: index < 3 ? 'logged' : 'upcoming',
    score: [8, 7, 4][index] ?? null,
  })),
  habits: habitsFixture().map((habit) => ({
    habit_id: habit.id,
    name: habit.name,
    kind: habit.kind,
    done: 2,
    rest_days: 0,
    out_of: 2,
  })),
  insight: { code: 'on_track', habit_id: null, done: null, out_of: null },
});

export const lastWeekFixture = (): Program['current_week'] => ({
  number: 2,
  start_date: '2027-01-09',
  end_date: '2027-01-15',
  result: 'completed',
  average_score: 7.4,
  logged_days: 7,
  required_days: 6,
  days: weekDates(9).map((local_date, index) => ({
    local_date,
    state: 'logged',
    score: [7, 8, 6, 8, 7, 9, 7][index]!,
  })),
  habits: habitsFixture().map((habit, index) => ({
    habit_id: habit.id,
    name: habit.name,
    kind: habit.kind,
    done: [5, 7, 4, 6, 4, 7, 3][index]!,
    rest_days: index === 1 ? 2 : 0,
    out_of: 7,
  })),
  insight: { code: 'habit_behind', habit_id: uuid(107), done: 3, out_of: 7 },
});

export function programFixture(changes: Partial<Program> = {}): Program {
  return {
    id: programId,
    name: '13-week reset',
    template_code: 'fitness_reset',
    status: 'active',
    start_date: '2027-01-02',
    end_date: '2027-04-02',
    ended_on: null,
    length_weeks: 13,
    day_number: 17,
    day_count: 91,
    check_in_time: '21:30',
    habits: habitsFixture(),
    loggable_days: [
      dayFixture([1, 3, 4, 5, 6], { local_date: '2027-01-17', is_today: false }),
      dayFixture(),
    ],
    current_week: weekFixture(),
    weeks: Array.from({ length: 13 }, (_, index) => ({
      number: index + 1,
      result:
        index === 0
          ? 'not_completed'
          : index === 1
            ? 'completed'
            : index === 2
              ? 'in_progress'
              : 'upcoming',
    })),
    version: 1,
    local_date: '2027-01-18',
    ...changes,
  };
}

export const pastFixture = (changes: Partial<PastProgram> = {}): PastProgram => ({
  id: uuid(2),
  name: 'Better sleep',
  status: 'finished',
  start_date: '2026-11-01',
  end_date: '2026-11-28',
  ended_on: null,
  length_weeks: 4,
  weeks_completed: 3,
  average_score: 7.8,
  ...changes,
});

export function overviewFixture(changes: Partial<ProgramsOverview> = {}): ProgramsOverview {
  return {
    contract_version: '1.0',
    local_date: '2027-01-18',
    current: programFixture(),
    past: [],
    ...changes,
  };
}
