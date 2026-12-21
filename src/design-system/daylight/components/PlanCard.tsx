import React from 'react';
import type { Ref } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type PlanCardKind = 'timed' | 'priority' | 'untimed';

export type PlanCardProps = {
  title: string;
  /** For example "1:00–1:30 PM" or "Anytime". Supplied by the screen. */
  time: string;
  /** A status word on its own line, for example "Upcoming" or "Planned". */
  status?: string;
  /** More small lines under the time, for example "Times in America/New_York". */
  lines?: readonly string[];
  /** Stripe color: accent for timed, strong accent for priority, grey for untimed. */
  kind?: PlanCardKind;
  /** The tag shown for priority items. */
  priorityLabel?: string;
  onPress?: () => void;
  /** The card cannot be opened (the server did not list its action). */
  disabled?: boolean;
  /** Reaches the card's pressable, so the screen can restore focus when you come back. */
  pressableRef?: Ref<View>;
  accessibilityLabel?: string;
  testID?: string;
};

/** A card on the Plan screen: color stripe, title, time, optional PRIORITY. */
export function PlanCard({
  title,
  time,
  status,
  lines = [],
  kind = 'timed',
  priorityLabel = 'PRIORITY',
  onPress,
  disabled = false,
  pressableRef,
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
    accessibilityLabel ??
    [title, status, time, kind === 'priority' ? priorityLabel : undefined]
      .filter(Boolean)
      .join(', ');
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
        {status ? (
          <DayText variant="caption" color={kind === 'priority' ? 'accentStrong' : 'textSecondary'}>
            {status}
          </DayText>
        ) : null}
        <DayText variant="caption" color="textSecondary">
          {time}
        </DayText>
        {lines.map((line) => (
          <DayText key={line} variant="caption" color="textTertiary">
            {line}
          </DayText>
        ))}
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
      ref={pressableRef}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [box, { opacity: disabled ? 0.6 : pressed ? 0.86 : 1 }]}
    >
      {content}
    </DayPressable>
  );
}
