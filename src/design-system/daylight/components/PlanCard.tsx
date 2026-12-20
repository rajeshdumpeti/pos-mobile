import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type PlanCardKind = 'timed' | 'priority' | 'untimed';

export type PlanCardProps = {
  title: string;
  /** For example "1:00–1:30 PM" or "Anytime". Supplied by the screen. */
  time: string;
  /** Stripe color: accent for timed, strong accent for priority, grey for untimed. */
  kind?: PlanCardKind;
  /** The tag shown for priority items. */
  priorityLabel?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

/** A card on the Plan screen: color stripe, title, time, optional PRIORITY. */
export function PlanCard({
  title,
  time,
  kind = 'timed',
  priorityLabel = 'PRIORITY',
  onPress,
  accessibilityLabel,
  testID,
}: PlanCardProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes, spacing } = daylight;
  const stripe =
    kind === 'priority'
      ? colors.accentStrong
      : kind === 'timed'
        ? colors.accent
        : colors.circleRing;
  const label =
    accessibilityLabel ?? `${title}, ${time}${kind === 'priority' ? `, ${priorityLabel}` : ''}`;
  const content = (
    <>
      <View
        style={{
          width: sizes.planCardStripe,
          alignSelf: 'stretch',
          borderRadius: 2,
          backgroundColor: stripe,
        }}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <DayText variant="label">{title}</DayText>
        <DayText variant="caption" color="textSecondary">
          {time}
        </DayText>
      </View>
      {kind === 'priority' ? (
        <DayText variant="tag" color="accentStrong" maxFontSizeMultiplier={1.5}>
          {priorityLabel}
        </DayText>
      ) : null}
    </>
  );
  const box = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    minHeight: sizes.minTouchTarget,
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    borderRadius: radii.planCard,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  };
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={box} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [box, { opacity: pressed ? 0.86 : 1 }]}
    >
      {content}
    </DayPressable>
  );
}
