import { shortDate } from '@/features/workout/logic/dates';
import type { ReviewWeek } from '../types';
import { countFinished, isEmpty, isQuiet, type Facts } from './facts';
import { countOf, weekdayOf } from './words';

/** The coach in one line, with at most one button. */
export type Line = {
  small: string;
  title: string;
  calm?: boolean;
  button?: { label: string; spoken: string; action: 'see' | 'see_last' | 'change' | 'plan' };
};
const see = (action: 'see' | 'see_last' = 'see') => ({
  label: 'See it',
  spoken: 'See your week in four pictures',
  action,
});

export function weekLine(
  facts: Facts,
  week: ReviewWeek,
  /** Last week ended without a look at it, and there is something to see. */
  lastIsReady: boolean,
): Line {
  const count = countFinished(facts);
  const { review } = week;
  const isLatest = facts.today >= facts.start && facts.today <= facts.end;
  const daysOver = facts.today > facts.end ? daysAfter(facts) : 0;
  if (facts.going) {
    if (lastIsReady)
      return { small: 'Last week is ready', title: 'Shall we look?', button: see('see_last') };
    if (isEmpty(facts) && !week.has_earlier)
      return { small: 'Welcome', title: 'These fill up as you go' };
    return {
      small: 'So far this week',
      title: count ? `${countOf(count, 'thing')} done` : 'A calm start',
    };
  }
  if (review?.reviewed_at) {
    const { change } = review;
    if (change?.kind === 'let_go')
      return { small: 'Decided', title: `You let “${change.title}” go`, calm: true };
    if (change?.kind === 'plan') {
      const task = week.tasks.find(({ item }) => item.id === change.plan_item_id)?.item;
      const canChange = isLatest || daysOver <= 7;
      return {
        small: task?.completed_at ? 'Your change, done' : 'Your change for next week',
        title: change.title ?? '',
        calm: true,
        button:
          canChange && !task?.completed_at
            ? { label: 'See again', spoken: 'Look at this week again', action: 'see' }
            : undefined,
      };
    }
    return {
      small: 'Reviewed',
      title: 'No change this time',
      calm: true,
      button: daysOver <= 7 ? { ...see(), label: 'See again' } : undefined,
    };
  }
  // Long ago: only the facts. A change for a week that is over makes no sense.
  if (daysOver > 7)
    return { small: `Week of ${shortDate(facts.start)}`, title: `${countOf(count, 'thing')} done` };
  if (isQuiet(facts))
    return {
      small: 'A quiet week',
      title: 'Not enough to see a pattern',
      button: { label: 'Plan one', spoken: 'Plan one thing for next week', action: 'plan' },
    };
  const last = week.before.change_item;
  if (last?.completed_at && facts.finished.some(({ item }) => item.id === last.id))
    return {
      small: 'Your change worked out',
      title: `${last.title}: done`,
      calm: true,
      button: see(),
    };
  return { small: 'Your week is ready', title: `${countOf(count, 'thing')} done`, button: see() };
}
const daysAfter = (facts: Facts) =>
  Math.round((Date.parse(facts.today) - Date.parse(facts.end)) / 86_400_000);

export const waterLine = (total: number, logged: number) =>
  `${total === 1 ? 'glass' : 'glasses'} on ${countOf(logged, 'day')}`;
export const spokenDay = (date: string, today: string) =>
  date === today ? 'Today' : weekdayOf(date);
