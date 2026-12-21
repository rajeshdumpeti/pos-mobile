import React from 'react';
import { View, useWindowDimensions } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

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
}: ScreenHeaderProps) {
  const { daylight } = useTheme();
  const { colors, sizes } = daylight;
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
        alignItems: stacked ? 'stretch' : 'flex-start',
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
        <DayText variant="title" accessibilityRole="header">
          {greeting}
        </DayText>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignSelf: stacked ? 'flex-end' : 'auto' }}>
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel={bellLabel}
          onPress={onBellPress}
          style={[
            round,
            { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <Icon name="bell" size={19} />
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
                borderColor: colors.surface,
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
            style={{ fontSize: 16 }}
          >
            {initial}
          </DayText>
        </DayPressable>
      </View>
    </View>
  );
}
