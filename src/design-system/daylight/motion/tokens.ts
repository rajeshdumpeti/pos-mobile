/**
 * Daylight Pro motion tokens (pro-02 system board, pro-03 motion board). Plain numbers, so they
 * can be tested and read without the animation library.
 */
export const daylightDuration = {
  /** Press states, toggles, circle fill. */
  quick: 150,
  /** Sheets, tab content, toasts. */
  standard: 240,
  /** Coach crossfade, hand-offs. */
  gentle: 320,
  /** Every motion becomes an opacity crossfade of this length under Reduce Motion. */
  reduced: 150,
  /** Error shake (three steps). */
  shake: 300,
  /** How long a toast stays. */
  toastHold: 4000,
  /** New-item highlight fade. */
  highlightFade: 1200,
  /** Skeleton shimmer loop. */
  shimmer: 1200,
  /** Sun arc fill drawing in, first open of the day. */
  arcDraw: 600,
  /** Completion: title strike and fade. */
  completionSettle: 400,
} as const;
export type DaylightDurationToken = keyof typeof daylightDuration;

/** Cubic-bezier control points [x1, y1, x2, y2]. */
export const daylightBezier = {
  quick: [0, 0, 0.58, 1],
  standard: [0.2, 0, 0, 1],
  gentle: [0.2, 0, 0, 1],
} as const;

export const daylightSpring = {
  /** Completion check, chip select, tab pill. */
  snappy: { damping: 18, stiffness: 220 },
  /** Launch hand-off, sheet settle. */
  soft: { damping: 22, stiffness: 160 },
} as const;
export type DaylightSpringToken = keyof typeof daylightSpring;

/** Completion circle, frame by frame (pro-03 motion board). */
export const daylightCompletion = {
  pressScale: 0.92,
  checkOvershoot: 1.12,
  startScale: 0.8,
  /** Delay before the success haptic, after the light impact on press. */
  successHapticDelay: 240,
} as const;

/** Voice and chip pulses. */
export const daylightPulse = { micBreath: 1.08, ringLoop: 1600 } as const;
