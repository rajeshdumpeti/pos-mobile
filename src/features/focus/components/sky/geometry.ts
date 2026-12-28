/** Where everything in the sky stands. Pure numbers for one screen size. */
export type Sky = {
  width: number;
  height: number;
  /** The middle and the size of the sun. */
  x: number;
  y: number;
  radius: number;
  /** Rays begin here, outside the sun, and are this long. */
  inner: number;
  ray: number;
  /** The three hill lines. */
  hills: readonly [number, number, number];
};
export function skyFor(width: number, height: number): Sky {
  const small = height < 600;
  const radius = Math.min(width * 0.19, height * 0.095, 78);
  const lift = small ? 0.12 : 0;
  return {
    width,
    height,
    x: width / 2,
    y: height * (small ? 0.315 : 0.355),
    radius,
    inner: radius + 15,
    ray: radius * 0.62,
    hills: [height * (0.655 - lift), height * (0.7 - lift), height * (0.765 - lift)],
  };
}
/** The circle that can be turned: the sun, its rays and room for a finger. */
export const dialRadius = (sky: Sky) => sky.inner + sky.ray + 22;

export const PICK_RAYS = 60;
export const BREAK_RAYS = 24;
/** One place for every minute, like on a clock. In degrees. */
export const slotAngle = (index: number) => ((index + 0.5) / PICK_RAYS) * 360;
/** All rays with the same room between them. */
export const evenAngle = (index: number, count: number) =>
  ((index + 0.5) / Math.max(1, count)) * 360;
export const rayWidth = (sky: Sky, count: number) =>
  Math.min(7.5, ((2 * Math.PI * (sky.inner + sky.ray * 0.4)) / Math.max(count, 14)) * 0.5);

/** Always the same random numbers, so the sky is the same sky every time. */
function fixedRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}
/** x and y are shares of the screen. */
export type Spot = { x: number; y: number; size: number };

/** A place for every minute: around the sun, never on it and never behind the top buttons. */
export const starSpots: readonly Spot[] = (() => {
  const random = fixedRandom(91);
  const spots: Spot[] = [];
  for (let tries = 0; tries < 30_000 && spots.length < 240; tries += 1) {
    const x = 0.06 + random() * 0.88;
    const y = 0.13 + random() * 0.48;
    const away = Math.hypot((x - 0.5) * 390, (y - 0.355) * 796);
    const room = spots.length < 90 ? 20 : 9;
    const free = spots.every((spot) => Math.hypot((spot.x - x) * 390, (spot.y - y) * 796) > room);
    if (away > 124 && free) spots.push({ x, y, size: 1.3 + random() * 1.3 });
  }
  return spots;
})();
export const spotOf = (star: number) => starSpots[star % starSpots.length]!;

export const farStars: readonly Spot[] = (() => {
  const random = fixedRandom(7);
  return Array.from({ length: 46 }, () => ({
    x: random(),
    y: random() * 0.6,
    size: 0.4 + random() * 0.7,
  }));
})();
export type Cloud = Spot & { seconds: number };
export const clouds: readonly Cloud[] = (() => {
  const random = fixedRandom(23);
  return Array.from({ length: 4 }, (_, index) => ({
    x: random() * 1.5,
    y: 0.1 + index * 0.115 + random() * 0.03,
    size: 0.7 + random() * 0.6,
    /** How long it needs to cross the sky once. */
    seconds: 250 + random() * 250,
  }));
})();

type Wave = { swing: number; turns: number; shift: number };
const waves: readonly [Wave, Wave, Wave] = [
  { swing: 0.018, turns: 5.2, shift: 0.6 },
  { swing: 0.016, turns: 6.4, shift: 2.4 },
  { swing: 0.012, turns: 4.6, shift: 4.2 },
];
/** The height of a hill at one place. */
export function hillY(sky: Sky, hill: 0 | 1 | 2, x: number): number {
  const { swing, turns, shift } = waves[hill];
  const high = sky.height * swing;
  const turn = (x / sky.width) * turns;
  return (
    sky.hills[hill] + Math.sin(turn + shift) * high + Math.sin(turn * 2.3 + shift) * high * 0.3
  );
}
export function hillPath(sky: Sky, hill: 0 | 1 | 2): string {
  const points: string[] = [];
  for (let x = 0; x <= sky.width + 8; x += 8)
    points.push(`L${x.toFixed(0)} ${hillY(sky, hill, x).toFixed(1)}`);
  return `M0 ${sky.height}${points.join('')}L${(sky.width + 8).toFixed(0)} ${sky.height}Z`;
}
/** A small star with four points. */
export function starPath(x: number, y: number, size: number): string {
  return `${Array.from({ length: 8 }, (_, index) => {
    const angle = (index / 8) * 2 * Math.PI;
    const far = index % 2 ? size * 0.42 : size * 1.9;
    const at = `${(x + Math.sin(angle) * far).toFixed(1)} ${(y - Math.cos(angle) * far).toFixed(1)}`;
    return `${index ? 'L' : 'M'}${at}`;
  }).join('')}Z`;
}
