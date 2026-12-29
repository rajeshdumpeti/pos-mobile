import type { DaylightIconName } from '@/design-system/daylight';

/**
 * A plain timer only says "wait". A name says what the time is for. Every length belongs to one of
 * five kinds, so own minutes get a name too.
 */
export type Kind = {
  id: 'start' | 'one' | 'settle' | 'deep' | 'push';
  name: string;
  icon: DaylightIconName;
  /** What a tap on the card chooses. */
  minutes: number;
  /** The longest time that still has this name. */
  upTo: number;
  about: string;
  /** Said while the first part runs, and when the time is up. */
  first: string;
  last: string;
};
export const kinds: readonly Kind[] = [
  {
    id: 'start',
    name: 'Just start',
    icon: 'sunrise',
    minutes: 5,
    upTo: 14,
    about: 'For days when you don’t feel like it',
    first: 'Only a few minutes. You can do that.',
    last: 'You started. That was the hard part.',
  },
  {
    id: 'one',
    name: 'One thing',
    icon: 'target',
    minutes: 25,
    upTo: 29,
    about: 'For small jobs you want off your list',
    first: 'Everything else can wait.',
    last: 'One thing got all of you.',
  },
  {
    id: 'settle',
    name: 'Settle in',
    icon: 'book',
    minutes: 35,
    upTo: 44,
    about: 'For reading and learning, without a rush',
    first: 'No rush. Let it get quiet.',
    last: 'Quiet time, well used.',
  },
  {
    id: 'deep',
    name: 'Go deep',
    icon: 'layers',
    minutes: 55,
    upTo: 89,
    about: 'For coding, writing and studying',
    first: 'Only this matters now.',
    last: 'You went deep. That is rare.',
  },
  {
    id: 'push',
    name: 'Big push',
    icon: 'flag',
    minutes: 120,
    upTo: 240,
    about: 'For the work that moves you forward',
    first: 'Slow and steady. You have time.',
    last: 'That was a big push. Be proud.',
  },
];
export const kindOf = (minutes: number): Kind =>
  kinds.find((kind) => minutes <= kind.upTo) ?? kinds[kinds.length - 1]!;

/** "10 more min" is not a new start, so it has its own words. */
export const littleMore = {
  name: 'A little more',
  first: 'You are in it. Stay with it.',
  last: 'And a little more. It all counts.',
} as const;

/** One line at a time. It changes three times on the way, never more. */
export function runLine(first: string, share: number): string {
  if (share < 0.2) return first;
  if (share < 0.5) return 'You are in it. Stay with it.';
  return share < 0.85 ? 'More than half is done.' : 'Almost there. Bring it home.';
}
