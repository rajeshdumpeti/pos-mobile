/** How long each part of a pour takes. Quick is used while more taps are waiting. */
export const POUR_MS = {
  wake: 500,
  fly: 360,
  flyQuick: 200,
  tilt: 380,
  fill: 820,
  fillQuick: 520,
  smile: 850,
  surprise: 900,
  surpriseQuick: 300,
  dance: 2_600,
} as const;
