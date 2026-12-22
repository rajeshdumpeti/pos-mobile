<<<<<<< HEAD
import React, { type ReactNode } from 'react';
=======
import React from 'react';
>>>>>>> origin/develop
import { View, useWindowDimensions } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';
import { useGlassBlur } from './GlassCard';

export type ScreenHeaderProps = {
  /** For example "Wednesday, Dec 16". Leave out for a title-only header (Plan, Focus, Review). */
  dateText?: string;
  /** The title: "Good afternoon, Razz" on Today, the tab name elsewhere. */
  greeting: string;
  /** Optional status after the date, for example "On track". Shown with a green dot. */
  statusText?: string;
  /** Spoken name of the bell, including the unread count when known. */
  bellLabel: string;
  /** Draws the unread dot on the bell. */
  hasUnread?: boolean;
  onBellPress?: () => void;
  profileLabel: string;
  /** The letter on the avatar. */
  initial: string;
  onProfilePress?: () => void;
  testID?: string;
  /** Layered Glass: glass bell and a larger greeting. Wording is unchanged. */
  glass?: boolean;
  /** Sits right after the title and wraps below it when the text is large (Plan's date chip). */
  titleAccessory?: ReactNode;
  /**
   * Do not draw the title (the tab bar already names the screen). It stays in the screen for
   * VoiceOver as the heading, so the screen is still announced and reachable by heading.
   */
  hideTitle?: boolean;
};

/**
 * The top of Today: date and optional status, the greeting, a bell with an unread dot and the
 * profile avatar. All wording comes from the screen; nothing here is invented.
 */
export function ScreenHeader({
  dateText,
  greeting,
  statusText,
  bellLabel,
  hasUnread = false,
  onBellPress,
  profileLabel,
  initial,
  onProfilePress,
  testID,
  glass = false,
  titleAccessory,
  hideTitle = false,
}: ScreenHeaderProps) {
  const { daylight } = useTheme();
<<<<<<< HEAD
  const { colors, sizes, layered } = daylight;
  const blur = useGlassBlur();
  const bellFill = glass ? (blur ? layered.cardFill : layered.solidFill) : colors.surface;
  const bellBorder = glass ? layered.cardBorder : colors.fieldBorder;
=======
  const { colors, sizes } = daylight;
>>>>>>> origin/develop
  const { fontScale } = useWindowDimensions();
  // With very large text the bell and avatar sit on their own row so the title gets the full width.
  const stacked = fontScale > 1.4;
  const round = {
    width: sizes.minTouchTarget,
    height: sizes.minTouchTarget,
    borderRadius: sizes.minTouchTarget / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  return (
    <View
      testID={testID}
      style={{
        flexDirection: stacked ? 'column-reverse' : 'row',
<<<<<<< HEAD
        // Title-only headers centre the title, the date control, the bell and the avatar on one line.
        alignItems: stacked ? 'stretch' : dateText || statusText ? 'flex-start' : 'center',
=======
        alignItems: stacked ? 'stretch' : 'flex-start',
>>>>>>> origin/develop
        justifyContent: 'space-between',
        gap: 10,
      }}
    >
      <View style={{ flex: stacked ? 0 : 1, gap: 2 }}>
        {dateText || statusText ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {dateText ? (
              <DayText variant="support" color="textSecondary">
                {dateText}
              </DayText>
            ) : null}
            {statusText ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success }}
                />
                <DayText variant="buttonCompact" color="success" style={{ fontSize: 13 }}>
                  {statusText}
                </DayText>
              </View>
            ) : null}
          </View>
        ) : null}
<<<<<<< HEAD
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}
        >
          <DayText
            variant="title"
            accessibilityRole="header"
            style={[
              hideTitle
                ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden' }
                : { flexShrink: 1 },
              glass ? { fontSize: 32, lineHeight: 35, letterSpacing: -0.96 } : null,
            ]}
          >
            {greeting}
          </DayText>
          {titleAccessory}
        </View>
=======
        <DayText variant="title" accessibilityRole="header">
          {greeting}
        </DayText>
>>>>>>> origin/develop
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignSelf: stacked ? 'flex-end' : 'auto' }}>
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={bellLabel}
          onPress={onBellPress}
          style={[round, { borderWidth: 1, borderColor: bellBorder, backgroundColor: bellFill }]}
        >
          <Icon name="bell" size={20} />
          {hasUnread ? (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="screen-header-unread-dot"
              style={{
                position: 'absolute',
                top: 8,
                right: 9,
                width: 10,
                height: 10,
                borderRadius: 5,
                borderWidth: 2,
                borderColor: bellFill,
                backgroundColor: colors.accent,
              }}
            />
          ) : null}
        </DayPressable>
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={profileLabel}
          onPress={onProfilePress}
          style={[round, { backgroundColor: colors.dusk }]}
        >
          <DayText
            variant="headline"
            color="onDusk"
            maxFontSizeMultiplier={1.2}
<<<<<<< HEAD
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
=======
>>>>>>> origin/develop
            style={{ fontSize: 16 }}
          >
            {initial}
          </DayText>
        </DayPressable>
      </View>
    </View>
  );
}
