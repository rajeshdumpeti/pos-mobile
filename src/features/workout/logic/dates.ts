/** Calendar dates as "YYYY-MM-DD". Noon UTC keeps every calculation away from clock changes. */
const parse = (date: string) => new Date(`${date}T12:00:00Z`);
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(parse(date));

export function addDays(date: string, days: number): string {
  const value = parse(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

/** ISO weekday: 1 is Monday, 7 is Sunday. */
export const isoWeekday = (date: string) => parse(date).getUTCDay() || 7;
export const weekStart = (date: string) => addDays(date, 1 - isoWeekday(date));

/** "January 18" is never needed: a day is "Mon, Jan 18" or "Monday, January 18". */
export const shortDate = (date: string) => format(date, { month: 'short', day: 'numeric' });
export const longDate = (date: string) =>
  format(date, { weekday: 'long', month: 'long', day: 'numeric' });
export const dayNumber = (date: string) => format(date, { day: 'numeric' });

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const names = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;
export const weekdayName = (weekday: number) => names[weekday - 1] ?? '';
export const weekdayShort = (weekday: number) => weekdayName(weekday).slice(0, 3);

/** "2027-01" becomes "January 2027". */
export const monthName = (month: string) =>
  format(`${month}-15`, { month: 'long', year: 'numeric' });

/** "today", "tomorrow", "Wednesday", or "Feb 3" when it is more than a week away. */
export function dayName(date: string, today: string): string {
  const away = daysBetween(today, date);
  if (away === 0) return 'today';
  if (away === 1) return 'tomorrow';
  return away > 1 && away < 7 ? weekdayName(isoWeekday(date)) : shortDate(date);
}

/** "today", "tomorrow", "on Wednesday". */
export function onDay(date: string, today: string): string {
  const word = dayName(date, today);
  return word === 'today' || word === 'tomorrow' ? word : `on ${word}`;
}
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Monday, Wednesday and Friday". */
export function listWords(words: readonly string[]): string {
  if (words.length < 2) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}
