import type { ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';

export type AuthActionProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  loading?: boolean;
  /** Said and shown while waiting, for example "Signing in". */
  loadingLabel?: string;
  disabled?: boolean;
  leading?: ReactNode;
  accessibilityHint?: string;
};

/** The buttons of the login pages: every tap is seen, as in Workout. */
export function AuthAction({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  loadingLabel = 'One moment',
  disabled = false,
  leading,
  accessibilityHint,
}: AuthActionProps) {
  const { colors, layered, sizes } = useTheme().daylight;
  // An absent callback is an unavailable boundary, never a mock mutation.
  const off = disabled || !onPress;
  const flat = variant === 'text';
  const fill = flat
    ? 'transparent'
    : off
      ? colors.surfaceMuted
      : variant === 'primary'
        ? colors.accent
        : layered.raisedFill;
  const words =
    off && !flat
      ? 'textTertiary'
      : variant === 'primary'
        ? 'onAccent'
        : flat
          ? 'textSecondary'
          : 'textPrimary';
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy: loading }}
      disabled={off || loading}
      onPress={onPress}
      radius={27}
      glow={variant === 'primary' ? 'light' : 'dark'}
      style={{
        minHeight: flat ? sizes.minTouchTarget : sizes.button,
        paddingVertical: 8,
        paddingHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        borderWidth: flat ? 0 : 1,
        borderColor: variant === 'secondary' && !off ? layered.raisedBorder : fill,
        backgroundColor: fill,
        ...(variant === 'secondary' && !off ? layered.shadows.raised : null),
      }}
    >
      {loading ? <ActivityIndicator color={colors[words]} /> : leading}
      <DayText variant="button" color={words} style={{ flexShrink: 1, textAlign: 'center' }}>
        {loading ? loadingLabel : label}
      </DayText>
    </Touch>
  );
}
