/**
 * Geometry for the day arc: a quadratic curve in a 220 x 56 box (pro/source/today.html), left
 * end = 6 AM, right end = 9 PM. Pure functions so they can be tested and run on the UI thread.
 */
export const sunArc = {
  width: 220,
  height: 56,
  start: { x: 8, y: 52 },
  control: { x: 110, y: -22 },
  end: { x: 212, y: 52 },
  /** 6 AM and 9 PM, in minutes after midnight. */
  dayStartMinutes: 6 * 60,
  dayEndMinutes: 21 * 60,
} as const;

/** 0 at 6 AM, 1 at 9 PM, clamped. */
export function dayProgress(minutesAfterMidnight: number): number {
  'worklet';
  const span = sunArc.dayEndMinutes - sunArc.dayStartMinutes;
  const t = (minutesAfterMidnight - sunArc.dayStartMinutes) / span;
  return Math.min(1, Math.max(0, t));
}

/** A point on the arc at progress t (0 to 1). */
export function arcPoint(t: number): { x: number; y: number } {
  'worklet';
  const u = 1 - t;
  const { start, control, end } = sunArc;
  return {
    x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
    y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
  };
}

/** The arc from the left end to progress t, as an SVG path. t = 1 is the whole arc. */
export function arcPath(t: number): string {
  const { start, control } = sunArc;
  const cx = start.x + (control.x - start.x) * t;
  const cy = start.y + (control.y - start.y) * t;
  const to = arcPoint(t);
  return `M${start.x} ${start.y} Q${round(cx)} ${round(cy)} ${round(to.x)} ${round(to.y)}`;
}

/** Length of the arc up to progress t, by summing short chords. */
export function arcLength(t: number, steps = 48): number {
  let length = 0;
  let previous = arcPoint(0);
  for (let i = 1; i <= steps; i += 1) {
    const point = arcPoint((t * i) / steps);
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    previous = point;
  }
  return length;
}

const round = (n: number) => Math.round(n * 100) / 100;
