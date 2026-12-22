import type { DaylightBlob, DaylightLayered } from '../tokens';

/** Where a blob reaches nothing: 70% of its radius, as in the Layered Glass board. */
export const blobFadeStop = 0.7;
/** The halo behind the avatar is 280 pt wide. */
export const haloRadius = 140;
export const ringRadii = [98, 150] as const;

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
