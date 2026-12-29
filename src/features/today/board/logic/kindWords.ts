/**
 * A few kind words after a finished task. Small things get small words, and never the same twice in
 * a row. Only the big moments, like a finished workout, get more.
 */
export const kindWords = [
  'One less thing on your mind.',
  'Nice, keep going.',
  'You said it, you did it.',
  'That one was waiting for you.',
  'Good. What’s next?',
] as const;

let last = -1;
export function kindWord(): string {
  last = (last + 1) % kindWords.length;
  return kindWords[last]!;
}
