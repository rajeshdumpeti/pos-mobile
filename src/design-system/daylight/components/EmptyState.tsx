import React, { type Ref } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import type { DaylightIconName } from '../icons';
import { Button } from './Button';
import { DayText } from './DayText';
import { GlassCard } from './GlassCard';
import { SunArcMark } from './SunArcMark';

export type EmptyStateAction = {
  label: string;
  /** The spoken name, when it differs from the visible words ("Say it" is "Add by voice"). */
  accessibilityLabel?: string;
  icon?: DaylightIconName;
  onPress?: () => void;
  buttonRef?: Ref<View>;
};

export type EmptyStateProps = {
  title: string;
  body: string;
  /** A small caps line above the title, for example "NEXT BEST ACTION". */
  eyebrow?: string;
  /** A quiet line under the body, for example "Based on 0 eligible items; 0 remaining." */
  footnote?: string;
  /** One optional action, for example "Add a plan item". */
  actionLabel?: string;
  onAction?: () => void;
  /** Two side-by-side actions, for example "Say it" and "Type it". */
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  testID?: string;
  /** Layered Glass: drawn on a frosted card. Wording is unchanged. */
  glass?: boolean;
};

/** Nothing here yet: the sun set low on the right, a title and one line of explanation. */
export function EmptyState({
  title,
  body,
  eyebrow,
  footnote,
  actionLabel,
  onAction,
  primaryAction,
  secondaryAction,
  testID,
  glass = false,
}: EmptyStateProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const layout = {
    alignItems: 'center' as const,
    gap: spacing.sm,
    paddingVertical: spacing.xl + 4,
    paddingHorizontal: spacing.xxl,
  };
  const content = (
    <>
      <SunArcMark />
      {eyebrow ? (
        <DayText
          variant="overline"
          color="textTertiary"
          accessibilityRole="header"
          style={{ marginTop: spacing.xs }}
        >
          {eyebrow}
        </DayText>
      ) : null}
      <DayText
        variant="cardTitle"
        accessibilityRole="header"
        style={{ textAlign: 'center', marginTop: eyebrow ? 0 : spacing.xs }}
      >
        {title}
      </DayText>
      <DayText variant="bodyLarge" color="textSecondary" style={{ textAlign: 'center' }}>
        {body}
      </DayText>
      {footnote ? (
        <DayText variant="caption" color="textTertiary" style={{ textAlign: 'center' }}>
          {footnote}
        </DayText>
      ) : null}
      {primaryAction || secondaryAction ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
          {primaryAction ? (
            <Button
              label={primaryAction.label}
              accessibilityLabel={primaryAction.accessibilityLabel}
              leadingIcon={primaryAction.icon}
              variant="accent"
              size="compact"
              pressableRef={primaryAction.buttonRef}
              onPress={primaryAction.onPress}
            />
          ) : null}
          {secondaryAction ? (
            <Button
              label={secondaryAction.label}
              accessibilityLabel={secondaryAction.accessibilityLabel}
              leadingIcon={secondaryAction.icon}
              variant="secondary"
              size="compact"
              pressableRef={secondaryAction.buttonRef}
              onPress={secondaryAction.onPress}
            />
          ) : null}
        </View>
      ) : actionLabel ? (
        <Button
          label={actionLabel}
          variant="secondary"
          size="compact"
          onPress={onAction}
          style={{ marginTop: spacing.xs }}
        />
      ) : null}
    </>
  );
  if (glass) {
    return (
      <GlassCard testID={testID} radius={radii.card + 4} style={layout}>
        {content}
      </GlassCard>
    );
  }
  return (
    <View
      testID={testID}
      style={{
        ...layout,
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {content}
    </View>
  );
}
