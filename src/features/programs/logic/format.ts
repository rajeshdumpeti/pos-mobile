import type { HabitTarget, HabitUnit, ProgramHabit, TargetKind } from '../types';

const parse = (date: string) => new Date(`${date}T12:00:00Z`);

export function addDays(date: string, days: number): string {
  const value = parse(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
}

/** ISO weekday: 1 is Monday, 7 is Sunday. */
export function isoWeekday(date: string): number {
  return parse(date).getUTCDay() || 7;
}

export function shortDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(parse(date));
}

export function dayAndDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(parse(date));
}

export function weekdayName(date: string, style: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: style }).format(parse(date));
}

/** "23:00" is "11:00 PM". */
export function clockLabel(clock: string): string {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function clockMinutes(clock: string): number {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return hour * 60 + minute;
}

export function shiftClock(clock: string, minutes: number): string {
  const total = (clockMinutes(clock) + minutes + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export const unitLabels: Record<HabitUnit, string> = {
  min: 'min',
  hours: 'hours',
  pages: 'pages',
  g: 'grams',
  glasses: 'glasses',
  steps: 'steps',
  times: 'times',
};
const singular: Partial<Record<HabitUnit, string>> = {
  hours: 'hour',
  pages: 'page',
  glasses: 'glass',
  steps: 'step',
  times: 'time',
};

export function amountLabel(amount: number, unit: HabitUnit | null): string {
  const text = amount.toLocaleString('en-US');
  if (!unit) return text;
  if (unit === 'g') return `${text} g`;
  return `${text} ${(amount === 1 && singular[unit]) || unitLabels[unit]}`;
}

export function targetInWeek<T extends { from_week: number }>(
  targets: readonly T[],
  week: number,
): T | undefined {
  return [...targets]
    .sort((a, b) => a.from_week - b.from_week)
    .filter((target) => target.from_week <= week)
    .at(-1);
}

type Targeted = {
  target_kind: TargetKind;
  unit?: HabitUnit | null;
  targets: readonly HabitTarget[];
};

/** "20 min", "By 11:00 PM", or nothing for a habit you simply do. */
export function targetLabel(habit: Targeted, week: number): string | undefined {
  const target = targetInWeek(habit.targets, week);
  if (habit.target_kind === 'time' && target?.time) return `By ${clockLabel(target.time)}`;
  if (habit.target_kind === 'amount' && target?.amount)
    return amountLabel(target.amount, habit.unit ?? null);
  return undefined;
}

/** The line under a habit in a plan: "20 min, building to 40", "5 days a week". */
export function planLabel(habit: Targeted & { weekdays: readonly number[] }): string {
  const first = targetLabel(habit, 1);
  const last = targetInWeek(habit.targets, 99);
  const grows =
    habit.target_kind === 'amount' && last?.amount && last.amount !== habit.targets[0]?.amount;
  const target = grows
    ? `${first}, building to ${last.amount?.toLocaleString('en-US')}`
    : habit.target_kind === 'time' && last?.time && last.time !== habit.targets[0]?.time
      ? `${first}, then ${clockLabel(last.time)}`
      : first;
  const count = habit.weekdays.length;
  const days = count === 7 ? undefined : `${count} ${count === 1 ? 'day' : 'days'} a week`;
  return [target, days].filter(Boolean).join(' · ') || 'Every day';
}

export function pointsLabel(points: number): string {
  return `${points} ${points === 1 ? 'point' : 'points'}`;
}

/** "Weeks 5 to 9", "Week 13", "Weeks 10 on" is never needed: the length is always known. */
export function stageLabel(from: number, to: number): string {
  return from === to ? `Week ${from}` : `Weeks ${from} to ${to}`;
}

export function habitById(habits: readonly ProgramHabit[], id: string): ProgramHabit | undefined {
  return habits.find((habit) => habit.id === id);
}
