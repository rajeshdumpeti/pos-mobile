import type { SunKind } from '../art';

/** One part of the day in the sun: `total` things, `done` of them. */
export type SunPart = {
  kind: SunKind;
  name: string;
  line: string;
  total: number;
  done: number;
};
export type Ray = {
  key: string;
  kind: SunKind;
  /** 0 to 1. */
  fill: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
};

/** The drawing is 200 by 200 units. */
export const SUN_BOX = 200;
const GAP = 1.5;
/** One ray is one real thing. A very full day shares this many rays, and the words say the number. */
const MOST_RAYS = 16;

const raysOf = (part: SunPart) => Math.min(MOST_RAYS, part.total);

export function sunRays(
  parts: readonly SunPart[],
  inner: number,
  outer: number,
): { rays: Ray[]; width: number } {
  const shown = parts.filter((part) => part.total > 0);
  const slots = shown.reduce((sum, part) => sum + raysOf(part) + GAP, 0) || 1;
  const rays: Ray[] = [];
  let slot = GAP / 2 + 0.5;
  const point = (angle: number, radius: number) => ({
    x: SUN_BOX / 2 + Math.sin(angle) * radius,
    y: SUN_BOX / 2 - Math.cos(angle) * radius,
  });
  for (const part of shown) {
    const count = raysOf(part);
    const full = (part.done / part.total) * count;
    for (let index = 0; index < count; index += 1, slot += 1) {
      const angle = (slot / slots) * Math.PI * 2;
      rays.push({
        key: `${part.kind}-${index}`,
        kind: part.kind,
        fill: Math.max(0, Math.min(1, full - index)),
        from: point(angle, inner),
        to: point(angle, outer),
      });
    }
    slot += GAP;
  }
  const middle = (inner + outer) / 2.3;
  const width = Math.max(3.5, Math.min(12, ((2 * Math.PI * middle) / slots) * 0.62));
  return { rays, width };
}

export type SunDay = { date: string; parts: SunPart[] };
/** Nothing was planned and nothing was logged. We don't know why, so it is never shown as zero. */
export const isUnknown = (day: SunDay) =>
  day.parts.every((part) => part.done === 0 && (part.kind !== 'tasks' || part.total === 0));

export function tasksPart(total: number, done: number): SunPart {
  return {
    kind: 'tasks',
    name: 'To do',
    line: total === 0 ? 'Nothing planned' : `${done} of ${total} done`,
    total,
    done,
  };
}
export const waterPart = (count: number, goal: number): SunPart => ({
  kind: 'water',
  name: 'Water',
  line: count === 0 ? 'Not logged yet' : `${count} of ${goal} glasses`,
  total: goal,
  done: count,
});
export const trainingPart = (name: string, exercises: number): SunPart => ({
  kind: 'training',
  name: 'Training',
  line: `${name} done`,
  total: Math.max(1, exercises),
  done: Math.max(1, exercises),
});
/** One ray is 10 g of protein. */
export const foodPart = (grams: number, goal: number, line: string): SunPart => ({
  kind: 'food',
  name: 'Food',
  line,
  total: Math.max(1, Math.round(goal / 10)),
  done: Math.min(goal, grams) / (goal / Math.max(1, Math.round(goal / 10))),
});
