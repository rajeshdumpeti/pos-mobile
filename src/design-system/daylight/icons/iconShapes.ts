/** Pro icon set (pro-02 system board): 24 pt grid, drawn with round caps and joins. */
export type IconShape =
  | { path: string }
  | { circle: [cx: number, cy: number, r: number] }
  | { rect: [x: number, y: number, width: number, height: number, rx: number] };

const p = (path: string): IconShape => ({ path });
const c = (cx: number, cy: number, r: number): IconShape => ({ circle: [cx, cy, r] });
const r = (x: number, y: number, w: number, h: number, rx: number): IconShape => ({
  rect: [x, y, w, h, rx],
});

export const iconShapes = {
  bell: [p('M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z'), p('M10 20a2 2 0 0 0 4 0')],
  /** All exercises, and more choices, at the top of the gym screen. */
  list: [p('M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01')],
  more: [c(5.5, 12, 0.8), c(12, 12, 0.8), c(18.5, 12, 0.8)],
  mic: [r(9, 3, 6, 11, 3), p('M5 11a7 7 0 0 0 14 0M12 18v3')],
  plus: [p('M12 5v14M5 12h14')],
  minus: [p('M5 12h14')],
  home: [p('M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z')],
  /** Move a task to another time. */
  move: [p('M4 12h15M13 6l6 6-6 6')],
  /** Answers in "Make me a plan". */
  up: [p('M4 17l5.5-5.5 3.5 3.5L20 8M20 13V8h-5')],
  down: [p('M4 7l5.5 5.5 3.5-3.5L20 16M20 11v5h-5')],
  leaf: [p('M5 19c0-9 5-14 15-14 0 10-5 15-13 14M5 21c1-5 4-8 8-10')],
  sun: [
    c(12, 12, 4),
    p('M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5'),
  ],
  moon: [p('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z')],
  check: [p('M5 12.5l4.5 4.5L19 7.5')],
  chev: [p('M9 6l6 6-6 6')],
  /** Not in the 26-icon board; used by "Done today (n)" in the Today frames. */
  chevDown: [p('M6 9l6 6 6-6')],
  /** The completed footer on Today flips to this when it is open. */
  chevUp: [p('M6 15l6-6 6 6')],
  back: [p('M15 6l-6 6 6 6')],
  close: [p('M6 6l12 12M18 6 6 18')],
  cal: [r(3.5, 5, 17, 15, 3), p('M3.5 10h17M8 3v4M16 3v4')],
  clock: [c(12, 12, 8.5), p('M12 7.5V12l3 2')],
  info: [c(12, 12, 8.5), p('M12 11.5v4.5M12 8h.01')],
  flag: [p('M5.5 21V4M5.5 4h11l-2 4 2 4h-11')],
  edit: [p('M4 20h4L19 9l-4-4L4 16z'), p('M13.5 6.5l4 4')],
  eye: [p('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z'), c(12, 12, 3)],
  /** The password is hidden. */
  eyeOff: [
    p('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z'),
    c(12, 12, 3),
    p('M4 4l16 16'),
  ],
  lock: [r(5, 10.5, 14, 10, 2.5), p('M8 10.5V7.5a4 4 0 0 1 8 0v3')],
  mail: [r(3, 5.5, 18, 13, 2.5), p('M3.5 7l8.5 6 8.5-6')],
  user: [c(12, 8.5, 3.8), p('M4.5 20a7.5 7.5 0 0 1 15 0')],
  shield: [
    p('M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z'),
    p('M9 12l2.2 2.2L15.5 10'),
  ],
  wifi: [
    p('M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0'),
    c(12, 19, 1),
    p('M3 3l18 18'),
  ],
  alert: [c(12, 12, 9), p('M12 7.5v5.5M12 16.5v.5')],
  refresh: [p('M20 11a8 8 0 0 0-14.5-4.5M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5M20 20v-4h-4')],
  doc: [p('M6 3h8l4 4v14H6z'), p('M14 3v4h4M9 12h6M9 16h6')],
  out: [p('M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l4-4-4-4M14 12H4')],
  target: [c(12, 12, 8.5), c(12, 12, 4.5), c(12, 12, 0.8)],
  /** Review tab: a circled tick, built from the circle and tick shapes above. */
  checkCircle: [c(12, 12, 8.5), p('M8.5 12.5l2.5 2.5 4.5-5')],
  /** Priority marker on Today rows. */
  star: [p('M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z')],
  /** UI-M1 bottom bar and Quick Log. */
  sunrise: [
    p('M7 17a5 5 0 0 1 10 0'),
    p('M12 6v3M4.5 10.5l1.8 1.8M19.5 10.5l-1.8 1.8M3 17h18M8 21h8'),
  ],
  bars: [p('M6 20v-7M12 20V5M18 20v-10')],
  type: [p('M5 6V4.5h14V6M12 4.5V20M9 20h6')],
  drop: [p('M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.3 6-10.5 6-10.5z')],
  meal: [p('M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-2.3 1.2-3 4-3 7h3')],
  dumbbell: [p('M3.5 9.5v5M6.5 7v10M17.5 7v10M20.5 9.5v5M6.5 12h11')],
  card: [r(3, 5.5, 18, 13, 3), p('M3 10h18M7 15h3')],
  scale: [r(4, 4, 16, 16, 4), p('M8 9.5a5.5 4.5 0 0 1 8 0M12 9.5l1.3-1.8')],
  smile: [c(12, 12, 9), p('M8.5 14.5a4 4 0 0 0 7 0M9 9.5v.5M15 9.5v.5')],
  grid: [r(4, 4, 7, 7, 2), r(13, 4, 7, 7, 2), r(4, 13, 7, 7, 2), r(13, 13, 7, 7, 2)],
  heart: [
    p('M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'),
  ],
  /** Profile: app settings, this phone, and deleting. */
  sliders: [p('M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4')],
  /** Focus: reading, and going deep. */
  book: [
    p(
      'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13',
    ),
  ],
  layers: [p('M12 3.5l8.5 4.5-8.5 4.5L3.5 8zM3.5 12l8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5')],
  phone: [r(7, 3, 10, 18, 2.5), p('M11 18h2')],
  trash: [p('M4.5 7h15M9 7V4h6v3M6.5 7l1 13.5h9l1-13.5M10 11v5.5M14 11v5.5')],
} as const satisfies Record<string, readonly IconShape[]>;

export type DaylightIconName = keyof typeof iconShapes;
export const daylightIconNames = Object.keys(iconShapes) as DaylightIconName[];
