import { GLASS_COUNT } from '../types';

const FIRST_HOUR = 8;
const LAST_HOUR = 21;
const EVENING = 20 * 60;

/** How many glasses would be on pace by now: the first from 8 AM, all eight by the evening. */
export function glassesDue(minutes: number): number {
  const part = (minutes / 60 - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR);
  if (part < 0) return 0;
  return Math.min(GLASS_COUNT, Math.floor(part * GLASS_COUNT) + 1);
}

/** The quiet line on the card. It invites and never scolds, and late in the day it lets go. */
export function waterLine(count: number, minutes: number): string {
  if (count >= GLASS_COUNT) return 'All 8. You looked after yourself today.';
  if (minutes >= EVENING) return 'Enough for today. Sleep well.';
  if (minutes < 5 * 60) return 'Rest well. Water can wait till morning.';
  if (count === 0 && minutes < 11 * 60) return 'Good morning. Wake up with a glass.';
  const behind = glassesDue(minutes) - count;
  if (behind <= 0) return 'Nice. You’re keeping up.';
  if (count === 0) return 'A fresh glass is waiting for you.';
  return behind > 2 ? 'A cool glass would feel good now.' : 'Time for a sip.';
}

const compliments = [
  'Great start.',
  'Nice, two done.',
  'You’re on a roll.',
  'Halfway. Nice work.',
  'Fresh and going strong.',
  'Only two to go.',
  'Just one more.',
  'All 8. You did it.',
];
export const compliment = (count: number) =>
  compliments[Math.min(Math.max(count, 1), GLASS_COUNT) - 1]!;

/** One kind sentence under the 7 days. It never says "0 days". */
export function historyLine(counts: readonly number[]): string {
  const full = counts.filter((count) => count >= GLASS_COUNT).length;
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (full > 0)
    return `You drank all 8 on ${full} ${full === 1 ? 'day' : 'days'}. That’s real care.`;
  return total > 0
    ? 'Every glass counts. Keep going.'
    : 'A fresh start. One glass is enough to begin.';
}
