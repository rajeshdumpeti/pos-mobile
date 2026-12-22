import React, { type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon, type DaylightIconName } from '../icons';
import type { DaylightColorToken } from '../tokens';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';
import { GlassCard } from './GlassCard';

export type ListRowTone = 'accent' | 'dusk' | 'neutral';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  /** Third line, for example "Today · 2:45 PM". */
  meta?: string;
  /** An icon on a tinted tile at the left. */
  leadingIcon?: DaylightIconName;
  /** Tile color: accent (orange) and dusk (indigo) tints, or a neutral grey. */
  leadingTone?: ListRowTone;
  /** A custom leading node instead of the icon tile. */
  leading?: ReactNode;
  /** Tile size: large (48) for inbox rows, compact (40) for profile rows. */
  size?: 'large' | 'compact';
  /** At the right: a chevron, an unread dot, plain text, or your own node. */
  trailing?: 'none' | 'chevron' | ReactNode;
  /** The unread dot. Also makes the title bold and is spoken as "Unread". */
  unread?: boolean;
  /** Text at the right, for example "Completed". */
  trailingText?: string;
  trailingTextTone?: 'success' | 'secondary';
  /** Danger-colored title and icon, for example Log out. */
  destructive?: boolean;
  onPress?: () => void;
  /** Hairline under the row. */
  divider?: boolean;
  unreadLabel?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Dims the row and ignores presses, for example while a request is working. */
  disabled?: boolean;
  testID?: string;
  /** Profile look inside a glass `ListGroup`: 38 pt tile, 16 pt title, at least 54 high. */
  glass?: boolean;
};

const tiles: Record<ListRowTone, { fill: DaylightColorToken; icon: DaylightColorToken }> = {
  accent: { fill: 'accentSoft', icon: 'accentStrong' },
  dusk: { fill: 'duskSoft', icon: 'dusk' },
  neutral: { fill: 'surfaceMuted', icon: 'textPrimary' },
};

/** One row of the inbox or the profile list. Group rows in a `ListGroup` card when needed. */
export function ListRow({
  title,
  subtitle,
  meta,
  leadingIcon,
  leadingTone = 'neutral',
  leading,
  size = 'large',
  trailing = 'none',
  unread = false,
  trailingText,
  trailingTextTone = 'secondary',
  destructive = false,
  onPress,
  divider = false,
  unreadLabel = 'Unread',
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
  testID,
  glass = false,
}: ListRowProps) {
  const { daylight } = useTheme();
  const { colors, sizes, spacing } = daylight;
  const tile = glass ? 38 : size === 'large' ? 48 : 40;
  const look = destructive
    ? { fill: 'surfaceMuted' as const, icon: 'danger' as const }
    : tiles[leadingTone];

  const lead =
    leading ??
    (leadingIcon ? (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: tile,
          height: tile,
          borderRadius: glass ? 12 : size === 'large' ? 16 : 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors[look.fill],
        }}
      >
        <Icon name={leadingIcon} size={glass || size !== 'large' ? 20 : 22} color={look.icon} />
      </View>
    ) : null);

  const spoken =
    accessibilityLabel ??
    [unread ? unreadLabel : undefined, title, subtitle, meta, trailingText]
      .filter(Boolean)
      .join(', ');

  const body = (
    <>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <DayText
          variant="rowTitle"
          color={destructive ? 'danger' : 'textPrimary'}
          style={[
            glass ? { fontSize: 16, lineHeight: 21 } : null,
            unread ? { fontFamily: daylight.type.button.fontFamily } : null,
          ]}
        >
          {title}
        </DayText>
        {subtitle ? (
          <DayText variant="body" color="textSecondary">
            {subtitle}
          </DayText>
        ) : null}
        {meta ? (
          <DayText variant="caption" color="textSecondary">
            {meta}
          </DayText>
        ) : null}
      </View>
      {trailingText ? (
        <DayText
          variant="buttonCompact"
          color={trailingTextTone === 'success' ? 'success' : 'textSecondary'}
        >
          {trailingText}
        </DayText>
      ) : null}
      {unread ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="list-row-unread-dot"
          style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }}
        />
      ) : null}
      {trailing === 'chevron' ? <Icon name="chev" size={20} color="textSecondary" /> : null}
      {trailing !== 'none' && trailing !== 'chevron' ? trailing : null}
    </>
  );

  const box: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: glass ? 54 : sizes.minTouchTarget + 12,
    paddingVertical: glass ? spacing.xs : spacing.sm,
    borderBottomWidth: divider ? 1 : 0,
    borderBottomColor: glass ? daylight.layered.divider : colors.border,
  };
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={spoken} style={box} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [box, { opacity: disabled ? 0.55 : pressed ? 0.86 : 1 }]}
    >
      {body}
    </DayPressable>
  );
}

/** A rounded card that holds a few rows, like the profile list. Dividers go between its rows. */
export function ListGroup({
  children,
  style,
  testID,
  glass = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** A glass card (radius 24) instead of the plain card. */
  glass?: boolean;
}) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  if (glass)
    return (
      <GlassCard radius={24} testID={testID} style={[{ paddingHorizontal: spacing.md }, style]}>
        {children}
      </GlassCard>
    );
  return (
    <View
      testID={testID}
      style={[
        {
          paddingHorizontal: spacing.md + 2,
          borderRadius: radii.card,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
