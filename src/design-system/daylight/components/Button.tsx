import React, { type Ref } from 'react';
import {
  ActivityIndicator,
  View,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon, type DaylightIconName } from '../icons';
import type { DaylightColorToken } from '../tokens';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'text';
export type ButtonSize = 'large' | 'compact';

export type ButtonProps = {
  /** Names the outcome, for example "Add to Thursday". Also the spoken label. */
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** Large is 54 high; compact is 40 high with a 44 pt touch area. */
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  leadingIcon?: DaylightIconName;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** For a button that shows or hides something: tells VoiceOver whether it is open. */
  expanded?: boolean;
  /** Reaches the button, so a screen can restore focus when you come back. */
  pressableRef?: Ref<View>;
  accessibilityRole?: AccessibilityRole;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type Look = { fill: string; border: string; text: DaylightColorToken };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'large',
  disabled = false,
  loading = false,
  leadingIcon,
  accessibilityLabel,
  accessibilityHint,
  expanded,
  pressableRef,
  accessibilityRole = 'button',
  style,
  testID,
}: ButtonProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes, spacing } = daylight;
  const unavailable = disabled || loading;
  const compact = size === 'compact';

  const looks: Record<ButtonVariant, Look> = {
    // The main button of a page is orange everywhere.
    primary: { fill: colors.accent, border: colors.accent, text: 'onAccent' },
    accent: { fill: colors.accent, border: colors.accent, text: 'onAccent' },
    secondary: { fill: colors.surface, border: colors.border, text: 'textPrimary' },
    text: { fill: 'transparent', border: 'transparent', text: 'textSecondary' },
  };
  const look: Look =
    disabled && !loading
      ? {
          fill: variant === 'text' ? 'transparent' : colors.surfaceMuted,
          border: variant === 'text' ? 'transparent' : colors.surfaceMuted,
          text: 'textTertiary',
        }
      : looks[variant];

  return (
    <DayPressable
      ref={pressableRef}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: unavailable, busy: loading, expanded }}
      disabled={unavailable}
      onPress={onPress}
      hitSlop={compact ? { top: 2, bottom: 2 } : undefined}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: compact
            ? sizes.compactButton
            : variant === 'text'
              ? sizes.minTouchTarget
              : sizes.button,
          minWidth: sizes.minTouchTarget,
          borderRadius: compact ? radii.compactButton : radii.button,
          paddingHorizontal: compact ? spacing.md : spacing.xl,
          alignSelf: compact ? 'flex-start' : 'stretch',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          backgroundColor: look.fill,
          borderColor: look.border,
          opacity: pressed ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[look.text]} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          {leadingIcon ? <Icon name={leadingIcon} size={18} color={look.text} /> : null}
          <DayText
            variant={compact ? 'buttonCompact' : 'button'}
            color={look.text}
            style={{ textAlign: 'center', flexShrink: 1 }}
          >
            {label}
          </DayText>
        </View>
      )}
    </DayPressable>
  );
}
