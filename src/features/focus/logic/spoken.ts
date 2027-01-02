import type { FocusView } from '../types';
import { minutesLabel, wholeMinutes, type FinishedRound } from './timer';

/**
 * What the coach says when the time is up. Minutes only: what the focus was about is never said,
 * others may hear it. Less than yesterday is not mentioned.
 */
export function focusSpoken(round: FinishedRound, view?: FocusView): string {
  const minutes = wholeMinutes(round.focusedMs);
  const day = view?.days.at(-1);
  const parts = [`${minutesLabel(minutes)} of focus, done.`];
  if (view && day) {
    // This round may still be on its way to the server.
    const here = view.rounds.some((one) => one.id === round.id) ? 0 : round.focusedMs;
    const today = wholeMinutes(day.focused_seconds * 1000 + here);
    const yesterday = wholeMinutes((view.days.at(-2)?.focused_seconds ?? 0) * 1000);
    const more = today - yesterday;
    const isMore = yesterday > 0 && more > 0;
    if (isMore || today > minutes)
      parts.push(
        `That makes ${minutesLabel(today)} today${isMore ? `, ${more} more than yesterday` : ''}.`,
      );
  }
  return [...parts, 'Time for a break.'].join(' ');
}
