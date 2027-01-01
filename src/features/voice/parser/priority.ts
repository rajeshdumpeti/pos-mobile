import { consume, matchWords, type Scan } from './tokens';

/** "It's a priority": the whole remark goes, or "it's a" would stay in the title. */
const REMARKS: ReadonlyArray<readonly string[]> = [["it's"], ['it', 'is'], ['this', 'is']].flatMap(
  (lead) =>
    [
      ['a', 'high', 'priority'],
      ['a', 'top', 'priority'],
      ['a', 'priority'],
      ['high', 'priority'],
      ['top', 'priority'],
      ['very', 'important'],
      ['important'],
      ['very', 'urgent'],
      ['urgent'],
    ].map((rest) => [...lead, ...rest]),
);

/** Longer phrases first. */
const PHRASES: ReadonlyArray<readonly string[]> = [
  ...REMARKS,
  ['high', 'priority'],
  ['top', 'priority'],
  ['urgent'],
  ['important'],
  ['priority'],
];

/** Marks priority words as used and returns whether any were found. */
export function scanPriority(scan: Scan): boolean {
  let found = false;
  for (let i = 0; i < scan.tokens.length; i += 1) {
    for (const phrase of PHRASES) {
      if (matchWords(scan, i, phrase)) {
        consume(scan, i, i + phrase.length);
        found = true;
        break;
      }
    }
  }
  return found;
}
