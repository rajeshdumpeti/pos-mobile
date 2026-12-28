/**
 * The colours of the Focus sky. It is a picture of the day, not a card, so it looks the same in
 * light and dark mode. White words stay readable on the hills and on the upper sky of every stage.
 */
export const sky = {
  /** Top, middle and horizon. Each stage begins at its share of the way from day (0) to night (1). */
  stages: [
    { from: 0, colors: ['#225E91', '#4F93C4', '#F6DDB0'] },
    { from: 0.42, colors: ['#35508C', '#8A6CA0', '#F7B06C'] },
    { from: 0.72, colors: ['#26305F', '#6A4684', '#E4775C'] },
    { from: 1, colors: ['#0A1029', '#141E46', '#2E3A6C'] },
  ],
  /** Far, middle and near hill. */
  hills: {
    day: ['#2F6F73', '#215A5E', '#17454B'],
    night: ['#141F3F', '#0F1833', '#0A1126'],
  },
  disc: ['#FFE7A8', '#FFC46B', '#F6A07A', '#EDF1FA'],
  moonMark: '#A0ACCD',
  glow: { day: '#FFD98A', night: '#EDF1FA' },
  ray: '#FFD98A',
  star: '#FFF2CF',
  lamp: '#FFD07A',
  white: '#FFFFFF',
  ink: '#1D2430',
  accent: '#F2994A',
  soft: 'rgba(255,255,255,0.9)',
  glass: 'rgba(255,255,255,0.17)',
  shade: 'rgba(12,18,36,0.4)',
  field: 'rgba(8,16,34,0.42)',
  fieldEdge: 'rgba(255,255,255,0.55)',
  /** Behind the words while the keyboard is open. */
  dim: 'rgba(8,14,32,0.72)',
} as const;
