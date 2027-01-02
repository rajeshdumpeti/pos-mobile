/** Only the first name, the way a coach says it. */
const withName = (words: string, name?: string) => {
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${words}, ${first}.` : `${words}.`;
};
export const wellDone = (name?: string) => withName('Well done', name);
export const hi = (name?: string) => withName('Hi', name);

/** Said once, when the person switches it on in Profile. */
export const HELLO = 'I will tell you when you did something good.';
