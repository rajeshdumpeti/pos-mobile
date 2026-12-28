import { ceilTo, isoOf } from '@/features/plan/freeTime';
import { shiftDate } from '@/features/plan/calendar';
import { friendlyTime } from '../../presentation';
import { localDate, timestampInZone } from '../../time';
import type { PlanItem } from '../../types';
import { MINUTE, momentOf, openInOrder } from './day';

export type Different = 'short' | 'tired' | 'busy';
/** New date and times for one task. */
export type Move = {
  item: PlanItem;
  date: string;
  start: string | null;
  end: string | null;
  /** "8:00 PM → now" */
  words: string;
};
export type Proposal = { title: string; text: string; moves: Move[] };

/**
 * "Something different today?" It only proposes. Nothing changes until the person says yes, and
 * things with a time are never moved without being asked for.
 */
export function proposalFor(
  kind: Different,
  items: readonly PlanItem[],
  now: Date,
  today: string,
): Proposal {
  const open = openInOrder(items);
  const tomorrow = shiftDate(today, 1);
  const wait = (list: PlanItem[]): Move[] =>
    tomorrow
      ? list.map((item) => ({
          item,
          date: tomorrow,
          start: null,
          end: null,
          words: 'moves to tomorrow',
        }))
      : [];
  if (kind === 'short') {
    const item = open.find((one) => momentOf(one, now.getTime()) === 'ahead');
    const move = item && moveToNow(item, now, today);
    return move
      ? {
          title: '10 minutes is enough for one thing',
          text: 'You could start this one now. Then it is off your list for later.',
          moves: [move],
        }
      : {
          title: 'Then keep it small',
          text: 'Nothing has to move. Pick the smallest thing in your list, or take a break.',
          moves: [],
        };
  }
  const flexible = open.filter((item) => momentOf(item, now.getTime()) === 'anytime');
  if (kind === 'tired') {
    const moves = wait(flexible.filter((item) => !item.is_priority));
    return moves.length
      ? {
          title: 'Then we make the day lighter',
          text: 'These have no time and are not a priority, so they can wait.',
          moves,
        }
      : {
          title: 'Your day is already light',
          text: 'There is nothing I would move. You can stop whenever you like.',
          moves: [],
        };
  }
  const moves = wait(flexible);
  return moves.length
    ? {
        title: 'Okay. I clear what I can',
        text: 'Only things with a time stay where they are. Other people may count on them.',
        moves,
      }
    : {
        title: 'Nothing needs to move',
        text: 'Go and take care of it.',
        moves: [],
      };
}

/** The same length, starting now. Not offered when that would pass midnight. */
function moveToNow(item: PlanItem, now: Date, today: string): Move | undefined {
  const start = ceilTo(now.getTime(), 5);
  const length = item.scheduled_end_at
    ? Date.parse(item.scheduled_end_at) - Date.parse(item.scheduled_start_at!)
    : 0;
  if (localDate(new Date(start), item.timezone) !== today) return undefined;
  if (start >= Date.parse(item.scheduled_start_at!) - MINUTE) return undefined;
  const stamp = (ms: number) => timestampInZone(isoOf(ms), item.timezone);
  return {
    item,
    date: today,
    start: stamp(start),
    end: length > 0 ? stamp(start + length) : null,
    words: `${friendlyTime(item.scheduled_start_at!, item.timezone)} → now`,
  };
}
