import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/design-system/theme';

import type { DaylightColorToken } from '../tokens';

export type SunArcMarkProps = {
  /** Width in points. Default 76, which gives the 62 pt wide hump of the Pro empty state. */
  width?: number;
  /** Where the sun sits on the arch, 0 (left foot) to 1 (right foot). Default 0.8: a low sun on the right. */
  sunAt?: number;
  arcColor?: DaylightColorToken;
  testID?: string;
};

// A hump 112 wide and 64 high (pro-13-everyday--03), drawn as an elliptical arc.
const box = { width: 136, height: 80 };
const arch = { cx: 68, base: 72, rx: 56, ry: 64 };

/** The day arch with the sun on it: the brand mark, drawn small. Decorative. */
export function SunArcMark({ width = 76, sunAt = 0.8, arcColor = 'ink', testID }: SunArcMarkProps) {
  const { daylight } = useTheme();
  // Angle runs from 180 degrees (left foot) to 0 (right foot).
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, sunAt)));
  const sun = {
    x: arch.cx + arch.rx * Math.cos(angle),
    y: arch.base - arch.ry * Math.sin(angle),
  };
  return (
    <Svg
      width={width}
      height={(width * box.height) / box.width}
      viewBox={`0 0 ${box.width} ${box.height}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID ?? 'sun-arc-mark'}
    >
      <Path
        d={`M${arch.cx - arch.rx} ${arch.base} A${arch.rx} ${arch.ry} 0 0 1 ${arch.cx + arch.rx} ${arch.base}`}
        fill="none"
        stroke={daylight.colors[arcColor]}
        strokeWidth={11}
        strokeLinecap="round"
      />
      <Circle cx={sun.x} cy={sun.y} r={19} fill={daylight.colors.accent} />
    </Svg>
  );
}
