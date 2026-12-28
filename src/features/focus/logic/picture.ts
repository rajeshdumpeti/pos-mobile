import { BREAK_RAYS, PICK_RAYS, evenAngle } from '../components/sky/geometry';
import { breakLeftMs, focusedMs, lengthOf, totalMinutes, wholeMinutes, type Focus } from './timer';

/** What the sky shows at one moment. Pure, so every step can be checked without a screen. */
export type Picture = {
  /** 0 is day, 1 is night. */
  night: number;
  /** How long each ray is, 0 to 1. */
  lengths: number[];
  /** One star each. */
  stars: number;
  /** Where the last finished minute left the sun, in degrees. */
  angle: number;
};
const rays = (count: number, long: (index: number) => number) =>
  Array.from({ length: count }, (_, index) => Math.round(long(index) * 100) / 100);
const between = (value: number) => Math.min(1, Math.max(0, value));

/** Choosing: every ray is one minute. */
export const pickPicture = (minutes: number, focus: Focus | null, now: number): Picture => ({
  night: 0,
  lengths: rays(PICK_RAYS, (index) => (index < minutes ? 1 : 0)),
  stars: focus ? totalMinutes(focus, now) : 0,
  angle: 0,
});
export function focusPicture(focus: Focus, now: number): Picture {
  const stars = totalMinutes(focus, now);
  const { round } = focus;
  if (focus.phase === 'run' && round) {
    const done = focusedMs(round, now);
    const gone = wholeMinutes(done);
    const count = round.minutes;
    return {
      night: done / lengthOf(round),
      lengths: rays(count, (index) =>
        index < gone ? 0 : index > gone ? 1 : Math.max(0.06, 1 - ((done / 60_000) % 1)),
      ),
      stars,
      angle: evenAngle(Math.max(0, gone - 1), count),
    };
  }
  if (focus.phase === 'break') {
    // The sun rises again: night goes, and the rays grow back one by one.
    const left = focus.breakMs ? breakLeftMs(focus, now) / focus.breakMs : 0;
    const last = focus.done.at(-1)?.minutes ?? 1;
    return {
      night: left,
      lengths: rays(BREAK_RAYS, (index) => between((1 - left) * BREAK_RAYS - index)),
      stars,
      angle: evenAngle(last - 1, last),
    };
  }
  return { night: 1, lengths: rays(BREAK_RAYS, () => 0), stars, angle: 0 };
}
/** Good-bye: a new morning. */
export const morningPicture = (stars: number): Picture => ({
  night: 0,
  lengths: rays(BREAK_RAYS, () => 1),
  stars,
  angle: 0,
});
