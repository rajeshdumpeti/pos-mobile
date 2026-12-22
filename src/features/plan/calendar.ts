import { z } from 'zod';
export function validCalendarDate(value: unknown): value is string {
  return z.iso.date().safeParse(value).success;
}
/** Calendar arithmetic on date components, never a local instant plus 24 hours. */
export function adjacentDate(value: string, direction: -1 | 1): string {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + direction);
  return date.toISOString().slice(0, 10);
}
export type PlanContext = { origin: 'plan'; selectedDate: string };
export function planContext(origin: unknown, selectedDate: unknown): PlanContext | undefined {
  return origin === 'plan' && validCalendarDate(selectedDate)
    ? { origin, selectedDate }
    : undefined;
}
/** The first and last dates the Plan accepts. */
export const MIN_PLAN_DATE = '0001-01-01';
export const MAX_PLAN_DATE = '9999-12-31';

/**
 * A date some days away, by calendar arithmetic. Undefined when the result is outside the dates
 * Plan accepts (0001-01-01 to 9999-12-31).
 */
export function shiftDate(value: string, days: number): string | undefined {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  const iso = date.toISOString();
  if (!/^\d{4}-/.test(iso)) return undefined;
  const key = iso.slice(0, 10);
  return key < MIN_PLAN_DATE || key > MAX_PLAN_DATE ? undefined : key;
}

/** The first day of the week for a locale, 0 = Sunday … 6 = Saturday. Sunday when unknown. */
export function localeFirstDay(locale?: string): number {
  try {
    const intl = new Intl.Locale(locale ?? Intl.DateTimeFormat().resolvedOptions().locale) as {
      weekInfo?: { firstDay?: number };
      getWeekInfo?: () => { firstDay?: number };
    };
    const first = (intl.getWeekInfo?.() ?? intl.weekInfo)?.firstDay;
    if (typeof first === 'number') return first % 7;
  } catch {
    /* Use the default. */
  }
  return 0;
}

/** The seven days of the week that holds `date`; a day outside the accepted dates is undefined. */
export function weekOf(date: string, firstDay: number): (string | undefined)[] {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const back = (weekday - firstDay + 7) % 7;
  return Array.from({ length: 7 }, (_, index) => shiftDate(date, index - back));
}

/** The Plan title: "Today, Dec 22", "Tomorrow, Dec 23", "Yesterday, Dec 21", else "Fri, Dec 25". */
export function dateTitle(date: string, today: string, locale?: string): string {
  const day = (key: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(
      new Date(`${key}T12:00:00Z`),
    );
  const short = day(date, { month: 'short', day: 'numeric' });
  if (date === today) return `Today, ${short}`;
  if (date === shiftDate(today, 1)) return `Tomorrow, ${short}`;
  if (date === shiftDate(today, -1)) return `Yesterday, ${short}`;
  return `${day(date, { weekday: 'short' })}, ${short}`;
}
