import { addDays, daysBetween } from '@/features/workout/logic/dates';

/** The geometry of the charts. Plain numbers, so every picture can be tested without drawing. */
export type Point = { x: number; y: number };
const round = (value: number) => Math.round(value * 100) / 100;
/** An angle in degrees, 0 on top and clockwise. */
export function pointAt(center: number, radius: number, degrees: number): Point {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return {
    x: round(center + radius * Math.cos(angle)),
    y: round(center + radius * Math.sin(angle)),
  };
}
export type Stroke = { d: string; length: number };
export function arcStroke(center: number, radius: number, from: number, to: number): Stroke {
  // A full circle has no end point of its own.
  const end = Math.min(to, from + 359.9);
  const [a, b] = [pointAt(center, radius, from), pointAt(center, radius, end)];
  return {
    d: `M${a.x} ${a.y}A${radius} ${radius} 0 ${end - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`,
    length: round((radius * (end - from) * Math.PI) / 180),
  };
}

/* ---------- the week as a sun: 300 by 300 ---------- */
export const SUN_SIZE = 300;
const SUN_INNER = 62;
export const DAY_ANGLE = 360 / 7;
/** A very full day shares this many rays. The numbers always say how many it really was. */
export const MOST_DAY_RAYS = 7;
export type WeekRay = {
  key: string;
  kind: 'task' | 'training' | 'none';
  from: Point;
  to: Point;
  tip?: Point;
  order: number;
};
export function weekRays(days: readonly { tasks: number; workouts: number }[]): WeekRay[] {
  const rays: WeekRay[] = [];
  days.forEach((day, index) => {
    const workouts = Math.min(2, day.workouts);
    const tasks = Math.min(MOST_DAY_RAYS - workouts, day.tasks);
    const kinds = [
      ...Array.from({ length: tasks }, () => 'task' as const),
      ...Array.from({ length: workouts }, () => 'training' as const),
    ];
    const middle = index * DAY_ANGLE;
    const add = (kind: WeekRay['kind'], angle: number, outer: number) =>
      rays.push({
        key: `${index}-${rays.length}`,
        kind,
        from: pointAt(SUN_SIZE / 2, SUN_INNER, angle),
        to: pointAt(SUN_SIZE / 2, outer, angle),
        tip: kind === 'training' ? pointAt(SUN_SIZE / 2, outer + 2, angle) : undefined,
        order: rays.length,
      });
    if (kinds.length === 0) return add('none', middle, SUN_INNER + 7);
    const gap = Math.min(11, 40 / kinds.length);
    kinds.forEach((kind, place) =>
      add(kind, middle + (place - (kinds.length - 1) / 2) * gap, kind === 'training' ? 106 : 98),
    );
  });
  return rays;
}
export const dayLabelAt = (index: number) => pointAt(SUN_SIZE / 2, 134, index * DAY_ANGLE);

/* ---------- rings: 100 by 100 ---------- */
/** One piece for each planned thing, the finished ones first. */
export function ringPieces(done: number, goal: number): { track: Stroke; full: boolean }[] {
  const count = Math.min(12, Math.max(goal, done, 1));
  const full = Math.min(done, count);
  const gap = count === 1 ? 0 : Math.min(25, 160 / count);
  const step = 360 / count;
  return Array.from({ length: count }, (_, index) => ({
    track: arcStroke(50, 41, index * step + gap / 2, (index + 1) * step - gap / 2),
    full: index < full,
  }));
}
/** Focus: one round is one hour, or more when there is a lot. */
export function focusRounds(seconds: number): {
  hours: number;
  rounds: { radius: number; arc?: Stroke }[];
} {
  const minutes = Math.floor(seconds / 60);
  let hours = 1;
  while (minutes / 60 / hours > 3) hours *= 2;
  const share = minutes / 60 / hours;
  const count = Math.max(1, Math.ceil(share));
  return {
    hours,
    rounds: Array.from({ length: count }, (_, index) => {
      const radius = 43 - index * 13;
      const fill = Math.min(1, share - index);
      return { radius, arc: fill > 0 ? arcStroke(50, radius, 0, fill * 360) : undefined };
    }),
  };
}

/* ---------- a glass: 24 by 48 ---------- */
const GLASS_TOP = 3;
const GLASS_BOTTOM = 45;
export const GLASS_OUTLINE = `M2 ${GLASS_TOP}L5 ${GLASS_BOTTOM}H19L22 ${GLASS_TOP}`;
/** The water in a glass, `share` from 0 to 1. Also runs on the UI thread. */
export function waterShape(share: number): string {
  'worklet';
  const level = 44 - 38 * Math.max(0, Math.min(1, share));
  const lean = (3 * (level - 3)) / 42;
  return `M${2 + lean} ${level}L${22 - lean} ${level}L19 44L5 44Z`;
}

/* ---------- the day as an arc: 220 wide ---------- */
const ARC_CENTER = { x: 110, y: 112 };
export const ARC_RADIUS = 70;
const FIRST_HOUR = 3;
const HOURS = 18;
export type ArcDot = Point & { key: string; hour: number; early: boolean };
/** One dot for each finished thing. Noon is on top. Dots of the same hour stand on each other. */
export function arcDots(minutes: readonly number[], isBest: (minute: number) => boolean): ArcDot[] {
  const used = new Map<number, number>();
  return [...minutes]
    .sort((a, b) => a - b)
    .map((minute, index) => {
      const hour = Math.round(minute / 60);
      const level = used.get(hour) ?? 0;
      used.set(hour, level + 1);
      const inside = Math.max(FIRST_HOUR + 1, Math.min(FIRST_HOUR + HOURS - 1, hour));
      const angle = Math.PI * (1 - (inside - FIRST_HOUR) / HOURS);
      // The third dot and later ones share the last place, so a very full hour stays in the picture.
      const radius = ARC_RADIUS + Math.min(level, 2) * 13.5;
      return {
        key: `${index}`,
        hour,
        early: isBest(minute),
        x: round(ARC_CENTER.x + radius * Math.cos(angle)),
        y: round(ARC_CENTER.y - radius * Math.sin(angle)),
      };
    });
}

/* ---------- the way of a task that kept moving: 290 wide ---------- */
export type Hop = { stroke: Stroke; order: number };
export type HopStop = { label: string; x: number; kind: 'way' | 'end' | 'empty' };
/** The seven days, and one more place at each end when the task came from before or went beyond. */
export function hops(
  path: readonly string[],
  start: string,
  dayName: (date: string) => string,
): { stops: HopStop[]; hops: Hop[] } {
  const end = addDays(start, 6);
  const before = path.some((date) => date < start);
  const after = path.some((date) => date > end);
  const columns = [
    ...(before ? ['Before'] : []),
    ...Array.from({ length: 7 }, (_, index) => dayName(addDays(start, index))),
    ...(after ? ['Later'] : []),
  ];
  const step = 246 / (columns.length - 1);
  const x = (column: number) => round(22 + column * step);
  const columnOf = (date: string) =>
    date < start
      ? 0
      : date > end
        ? columns.length - 1
        : daysBetween(start, date) + (before ? 1 : 0);
  // Two stops in the same place (both "Later") are one stop in the picture.
  const way = path.map(columnOf).filter((column, index, all) => column !== all[index - 1]);
  const last = way.at(-1);
  return {
    stops: columns.map((label, column) => ({
      label,
      x: x(column),
      kind: column === last ? 'end' : way.includes(column) ? 'way' : 'empty',
    })),
    hops: way.slice(1).map((column, index) => {
      const [a, b] = [x(way[index]!), x(column)];
      const wide = Math.abs(b - a);
      const height = Math.min(84, wide * 0.58);
      return {
        stroke: {
          d: `M${a} 50Q${round((a + b) / 2)} ${round(50 - height)} ${b - 3} 45`,
          length: round(wide * 1.25 + 4),
        },
        order: index,
      };
    }),
  };
}
