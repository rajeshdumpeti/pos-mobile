import React from 'react';
import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/design-system/theme';

import type { DaylightColorToken, DaylightTypeToken } from '../tokens';

export type DayTextProps = TextProps & {
  variant?: DaylightTypeToken;
  color?: DaylightColorToken;
};

/** Headings of 28 pt and larger stop growing at 2x (RD-M6): at the largest sizes they would break mid-word. */
const largeHeadings: ReadonlySet<DaylightTypeToken> = new Set(['display', 'title', 'metric']);

/** Text in a Daylight type style and color token. Scales with Dynamic Type. */
export function DayText({
  variant = 'body',
  color = 'textPrimary',
  style,
  ...props
}: DayTextProps) {
  const { daylight } = useTheme();
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={largeHeadings.has(variant) ? 2 : undefined}
      style={[daylight.type[variant], { color: daylight.colors[color] }, style]}
      {...props}
    />
  );
}
