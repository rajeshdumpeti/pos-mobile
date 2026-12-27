/**
 * The colours of the drawing itself: glass, water and the drop. Text, cards and buttons use the
 * design tokens. Each part has a light and a dark version, so the glasses read on both.
 */
export type WaterArt = {
  glassFill: string;
  outline: string;
  shine: string;
  shineSoft: number;
  shadow: string;
  shadowStrength: number;
  baseTop: string;
  baseBottom: string;
};
export const waterArt: Record<'light' | 'dark', WaterArt> = {
  light: {
    glassFill: 'rgba(243, 247, 250, 0.8)',
    outline: '#8CA2B7',
    shine: '#FFFFFF',
    shineSoft: 1,
    shadow: '#5D7288',
    shadowStrength: 0.42,
    baseTop: 'rgba(255, 255, 255, 0.9)',
    baseBottom: 'rgba(159, 182, 202, 0.75)',
  },
  dark: {
    glassFill: 'rgba(190, 212, 232, 0.08)',
    outline: '#7F95AA',
    shine: '#FFFFFF',
    shineSoft: 0.5,
    shadow: '#000000',
    shadowStrength: 0.5,
    baseTop: 'rgba(214, 230, 244, 0.38)',
    baseBottom: 'rgba(120, 145, 168, 0.4)',
  },
};

/** Water and the drop look the same in light and dark. */
export const waterBlue = {
  edge: '#1C66BC',
  bright: '#A5DBFF',
  middle: '#4CA0EA',
  deep: '#0E4C97',
  surfaceLight: '#E9F7FF',
  surfaceDark: '#7FC4F6',
  stream: '#5DB0F3',
  streamShine: '#E3F5FF',
};
export const dropArt = {
  light: '#E4F6FF',
  sky: '#9AD7FF',
  body: '#439CEB',
  edge: '#1A60B2',
  arm: '#2F83D6',
  hand: '#6DBBF6',
  rim: '#D3EEFF',
  cheek: '#FF9DA6',
  face: '#12315C',
  jug: '#EAF3FA',
  jugLine: '#7E97AF',
  spark: '#F2A44A',
};
