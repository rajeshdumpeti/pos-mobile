import type { DaylightBlob, DaylightLayered } from '../tokens';

/** Where a blob reaches nothing: 70% of its radius, as in the Layered Glass board. */
export const blobFadeStop = 0.7;
/** The halo behind the avatar is 280 pt wide. */
export const haloRadius = 140;
export const ringRadii = [98, 150] as const;
/** The rings are gone this far (pt) below the top of the screen. */
export const ringFadeEnd = 200;
/** The rings fade in over this many points just under the header. */
export const ringFadeIn = 16;

/**
 * How visible the rings are (0 to 1) at height `y`: none down to the bottom of the header, a short
 * fade-in, full strength, then a straight fade to nothing at `end`. The header is where the greeting,
 * the Plan day strip, the bell and the avatar sit, so the rings never cross them.
 */
export function ringVisibilityAt(y: number, headerBottom: number, end = ringFadeEnd) {
  const span = end - headerBottom;
  if (span <= ringFadeIn || y <= headerBottom || y >= end) return 0;
  const hold = ringFadeIn + (span - ringFadeIn) / 2;
  const t = y - headerBottom;
  return t < ringFadeIn ? t / ringFadeIn : t <= hold ? 1 : 1 - (t - hold) / (span - hold);
}

/** Gradient stops (offset 0 to 1 along header bottom to `end`) that give the same curve. */
export function ringFadeStops(headerBottom: number, end = ringFadeEnd) {
  const span = end - headerBottom;
  if (span <= ringFadeIn) return undefined;
  const hold = ringFadeIn + (span - ringFadeIn) / 2;
  return [
    { offset: 0, visibility: 0 },
    { offset: ringFadeIn / span, visibility: 1 },
    { offset: hold / span, visibility: 1 },
    { offset: 1, visibility: 0 },
  ] as const;
}

type Rgba = [number, number, number, number];

export function parseHex(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16)) as [
    number,
    number,
    number,
  ];
}

/** How strong a blob is at a point: linear from its peak at the centre to zero at the fade stop. */
export function blobAlphaAt(
  blob: DaylightBlob,
  px: number,
  py: number,
  width: number,
  height: number,
) {
  const distance = Math.hypot(px - blob.x * width, py - blob.y * height);
  const reach = blob.radius * width * blobFadeStop;
  return blob.alpha * Math.max(0, 1 - distance / reach);
}

export function haloAlphaAt(
  layered: DaylightLayered,
  px: number,
  py: number,
  center: { x: number; y: number },
) {
  return (
    layered.halo.alpha * Math.max(0, 1 - Math.hypot(px - center.x, py - center.y) / haloRadius)
  );
}

/** The colour behind a point once every blob and the halo are laid over the page base. */
export function backdropAt(
  layered: DaylightLayered,
  timeOfDay: keyof DaylightLayered['mesh'],
  px: number,
  py: number,
  width: number,
  height: number,
  headerCenter: { x: number; y: number },
): [number, number, number] {
  let color = parseHex(layered.pageBase);
  const layers: Rgba[] = layered.mesh[timeOfDay].map((blob) => [
    ...parseHex(blob.color),
    blobAlphaAt(blob, px, py, width, height),
  ]);
  layers.push([...parseHex(layered.halo.color), haloAlphaAt(layered, px, py, headerCenter)]);
  for (const [r, g, b, a] of layers) {
    color = [r * a + color[0] * (1 - a), g * a + color[1] * (1 - a), b * a + color[2] * (1 - a)];
  }
  return color;
}
