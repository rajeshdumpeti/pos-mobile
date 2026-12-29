import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/design-system/theme';

import type { DaylightColorToken } from '../tokens';
import { iconShapes, type DaylightIconName } from './iconShapes';

export type IconProps = {
  name: DaylightIconName;
  /** Rendered size in points; the drawing is a 24 pt grid scaled to this. Default 22. */
  size?: number;
  /** A Daylight color token. Default `textPrimary`. */
  color?: DaylightColorToken;
  /** Stroke on the 24 pt grid. Default 1.9. */
  strokeWidth?: number;
  /** Filled with its own colour, for example the star of a priority. */
  filled?: boolean;
  /**
   * Icons are decorative by default and hidden from VoiceOver; the control that holds them
   * carries the label. Pass a label only for an icon that stands alone.
   */
  accessibilityLabel?: string;
  testID?: string;
};

export function Icon({
  name,
  size = 22,
  color = 'textPrimary',
  strokeWidth = 1.9,
  filled = false,
  accessibilityLabel,
  testID,
}: IconProps) {
  const { daylight } = useTheme();
  const stroke = daylight.colors[color];
  const standalone = accessibilityLabel !== undefined;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? stroke : 'none'}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={standalone}
      accessibilityRole={standalone ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={standalone ? 'yes' : 'no-hide-descendants'}
      testID={testID ?? `daylight-icon-${name}`}
    >
      {iconShapes[name].map((shape, index) => {
        if ('path' in shape) return <Path key={index} d={shape.path} />;
        if ('circle' in shape) {
          const [cx, cy, radius] = shape.circle;
          return <Circle key={index} cx={cx} cy={cy} r={radius} />;
        }
        const [x, y, width, height, rx] = shape.rect;
        return <Rect key={index} x={x} y={y} width={width} height={height} rx={rx} />;
      })}
    </Svg>
  );
}
