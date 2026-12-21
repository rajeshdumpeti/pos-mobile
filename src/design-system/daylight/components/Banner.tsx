import React, { useEffect } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon, type DaylightIconName } from '../icons';
import type { DaylightColorToken } from '../tokens';
import { DayText } from './DayText';

export type BannerVariant = 'offline' | 'success' | 'notice' | 'error';

export type BannerProps = {
  variant: BannerVariant;
  message: string;
  /** A second, quieter line, for example "Last confirmed 2:41 PM" or a Support ID. */
  detail?: string;
  /** Overrides the variant's icon. */
  icon?: DaylightIconName;
  actionLabel?: string;
  onAction?: () => void;
  /** Force the alert role (for a stale or failed state that must interrupt). Errors always are. */
  alert?: boolean;
  /** Speak the message when the banner appears. Default true. */
  announce?: boolean;
  testID?: string;
};

type Look = {
  fill: DaylightColorToken;
  text: DaylightColorToken;
  icon: DaylightColorToken;
  glyph: DaylightIconName;
};

const looks: Record<BannerVariant, Look> = {
  offline: { fill: 'ink', text: 'onInk', icon: 'onInk', glyph: 'wifi' },
  success: { fill: 'successSoft', text: 'textPrimary', icon: 'success', glyph: 'check' },
  notice: { fill: 'duskSoft', text: 'textPrimary', icon: 'dusk', glyph: 'alert' },
  error: { fill: 'dangerSoft', text: 'textPrimary', icon: 'danger', glyph: 'alert' },
};

/**
 * One banner at a time, at the top of the content. Offline is ink, success is success-soft,
 * notice is a dusk tint, error is danger-soft.
 */
export function Banner({
  variant,
  message,
  detail,
  icon,
  actionLabel,
  onAction,
  alert = false,
  announce = true,
  testID,
}: BannerProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const look = looks[variant];

  useEffect(() => {
    if (announce) AccessibilityInfo.announceForAccessibility?.(message);
  }, [announce, message]);

  return (
    <View
      accessible
      accessibilityRole={variant === 'error' || alert ? 'alert' : undefined}
      accessibilityLabel={actionLabel ? undefined : message}
      accessibilityLiveRegion="polite"
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: daylight.sizes.minTouchTarget,
        paddingVertical: 11,
        paddingHorizontal: 14,
        borderRadius: radii.banner,
        backgroundColor: colors[look.fill],
      }}
    >
      <Icon name={icon ?? look.glyph} size={17} strokeWidth={2} color={look.icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <DayText
          variant="support"
          color={look.text}
          style={{ fontFamily: daylight.type.label.fontFamily }}
        >
          {message}
        </DayText>
        {detail ? (
          <DayText variant="caption" color={look.text === 'onInk' ? 'onInk' : 'textSecondary'}>
            {detail}
          </DayText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          hitSlop={{ top: 4, bottom: 4 }}
          style={{
            minHeight: daylight.sizes.minTouchTarget,
            justifyContent: 'center',
            paddingHorizontal: spacing.xs,
          }}
        >
          <DayText variant="link" color={variant === 'offline' ? 'onInkAccent' : 'accentStrong'}>
            {actionLabel}
          </DayText>
        </Pressable>
      ) : null}
    </View>
  );
}
