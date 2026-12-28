/**
 * Chart colours for the sun. One colour means one thing everywhere. Both sets were checked for
 * colour blindness and for contrast on the card. Food keeps its colour for when Food is built.
 */
export type SunKind = 'tasks' | 'water' | 'food' | 'training';
export const sunColors: Record<'light' | 'dark', Record<SunKind, string>> = {
  light: { tasks: '#D9701A', water: '#2F7FD1', food: '#2E8B57', training: '#A04FC4' },
  dark: { tasks: '#C97428', water: '#4C93E0', food: '#3FA56C', training: '#C06BDD' },
};

/** The coach card when nothing is waiting: the same dark card with a green light. */
export const calmStage = {
  gradient: ['#2A4A43', '#13201F'],
  glow: '#5FC28A',
} as const;
export const STAGE_GLOW = 0.2;
/** How long the light needs from a finished task to the sun. */
export const FLIGHT_MS = 850;
