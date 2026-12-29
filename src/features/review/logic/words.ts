import { friendlyTime } from '@/features/today/presentation';
import { localDate } from '@/features/today/time';
import type { PlanItem } from '@/features/today/types';
import { daysBetween, isoWeekday, weekdayName, weekdayShort } from '@/features/workout/logic/dates';
import type { Reason } from '../types';
import type { Slot } from './coach';

export const countOf = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;
export const weekdayOf = (date: string) => weekdayName(isoWeekday(date));
export const shortDay = (date: string) => weekdayShort(isoWeekday(date));

/** "2 h 10 min". Seconds are rounded down, as on the Focus screen. */
export function hoursAndMinutes(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}
export const dayAndTime = (slot: Slot, zone: string) =>
  [weekdayOf(slot.date), slot.start && friendlyTime(slot.start, zone)].filter(Boolean).join(', ');

/** Days between writing it down and finishing it. */
export const daysWaited = (item: PlanItem, doneOn: string, zone: string) =>
  daysBetween(localDate(new Date(item.created_at), zone), doneOn);

export const reasons: readonly { code: Reason; label: string }[] = [
  { code: 'no_time', label: 'No time' },
  { code: 'how_to_start', label: 'How to start?' },
  { code: 'no_energy', label: 'No energy' },
  { code: 'came_up', label: 'Something came up' },
  { code: 'not_important', label: 'Not important' },
];
