import React from 'react';
import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/design-system/theme';

import type { DaylightColorToken, DaylightTypeToken } from '../tokens';

export type DayTextProps = TextProps & {
  variant?: DaylightTypeToken;
  color?: DaylightColorToken;
};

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
      style={[daylight.type[variant], { color: daylight.colors[color] }, style]}
      {...props}
    />
  );
}
