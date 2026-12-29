import type { Area } from '../types';

/** What the picture shows: the whole body, only the upper part or only the legs, and what is lit. */
export type Body =
  | { kind: 'cardio' }
  | { kind: 'own' }
  | { kind: 'body'; view: 'upper' | 'legs' | 'whole'; lit: ReadonlySet<Area> };

/**
 * One picture for one exercise, or for a whole workout with every part it trains. Cardio and the
 * person's own exercises have a sign of their own, but only when there is nothing else.
 */
export function bodyFor(areas: readonly Area[]): Body {
  const lit = new Set(areas.filter((area) => area !== 'cardio' && area !== 'other'));
  if (lit.size === 0) return { kind: areas.includes('cardio') ? 'cardio' : 'own' };
  // One plank at the end does not make leg day something else.
  if (lit.size > 1) lit.delete('core');
  const legs = lit.has('legs');
  return { kind: 'body', view: !legs ? 'upper' : lit.size === 1 ? 'legs' : 'whole', lit };
}
/** The back is seen from behind, so it can't be lit together with the chest. */
export const isSeenFromBehind = (lit: ReadonlySet<Area>) =>
  lit.has('back') && !lit.has('chest') && !lit.has('core');
