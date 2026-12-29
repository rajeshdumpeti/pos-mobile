import { focusedMs, leftMs, minutesLabel, totalMinutes, wholeMinutes, type Focus } from './timer';

/** Four quiet things to do in a break. */
export const breakTips = [
  'Stand up and stretch a little.',
  'Look at something far away.',
  'Roll your shoulders, slowly.',
  'Rest your eyes for a moment.',
] as const;

export const keptLine = (minutes: number, name: string) =>
  `${minutesLabel(minutes)} of focus ${minutes === 1 ? 'is' : 'are'} saved${name ? ` for ${name}` : ''}.`;

/** One line about a timer that is on, for the rows outside the Focus screen. */
export function focusLine(focus: Focus, now: number): string {
  const { round } = focus;
  switch (focus.phase) {
    case 'run': {
      if (!round) return '';
      const left = Math.max(1, Math.ceil(leftMs(round, now) / 60_000));
      const words = round.pausedAt === null ? `${left} min left` : `Paused, ${left} min left`;
      return [focus.what, words].filter(Boolean).join(' · ');
    }
    case 'up':
      return 'Time is up. What next?';
    case 'break':
      return 'Your break is on';
    case 'again':
      return 'Ready for another round?';
    case 'end':
      return focus.done.every((one) => one.saved)
        ? `${minutesLabel(totalMinutes(focus, now))} done`
        : `${minutesLabel(totalMinutes(focus, now))}, not saved yet`;
  }
}

/** What the running round has reached so far, in whole minutes. */
export const minutesSoFar = (focus: Focus | null, now: number) =>
  focus?.round ? wholeMinutes(focusedMs(focus.round, now)) : 0;
