/** The same rule as the server: characters as people count them, not bytes. */
export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 1024;
export const charactersOf = (value: string) => Array.from(value).length;

const more = (count: number) =>
  `${PASSWORD_MIN - count} more character${PASSWORD_MIN - count === 1 ? '' : 's'}`;

export const passwordHint = 'At least 15 characters. A short sentence works well.';
/** While somebody is still typing: a friendly countdown, not an error. */
export const passwordCountdown = (count: number) => (count === 0 ? passwordHint : more(count));
/** After leaving the field or tapping the button. */
export const passwordTooShort = (count: number) =>
  count === 0
    ? 'Choose a password with at least 15 characters.'
    : `Too short: ${more(count)} needed.`;

export const MISMATCH = 'The passwords don’t match.';
export type Match = 'none' | 'good' | 'bad';
/** Says "wrong" as soon as it can't become right any more, and never while it still can. */
export function passwordMatch(password: string, again: string, finished: boolean): Match {
  if (!again) return 'none';
  if (again === password) return 'good';
  return finished || !password.startsWith(again) ? 'bad' : 'none';
}

/** 854 becomes "14:14". */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
