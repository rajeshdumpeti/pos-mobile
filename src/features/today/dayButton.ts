import { localDate } from './time';

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/**
 * The words on the button that saves a new item, naming the day in the item's time zone: "Add to
 * today", "Add to tomorrow", "Add to Wednesday" for the days up to six ahead of today, otherwise
 * "Add to Jan 4". `date` is the draft's calendar date (YYYY-MM-DD) and `zone` its IANA time zone.
 */
export function dayButtonLabel(date: string, zone: string, now: Date = new Date()): string {
  const today = localDate(now, zone);
  const ahead = daysBetween(today, date);
  if (ahead === 0) return 'Add to today';
  if (ahead === 1) return 'Add to tomorrow';
  const noon = new Date(`${date}T12:00:00Z`);
  if (ahead >= 2 && ahead <= 6)
    return `Add to ${new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'long' }).format(noon)}`;
  return `Add to ${new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(noon)}`;
}
