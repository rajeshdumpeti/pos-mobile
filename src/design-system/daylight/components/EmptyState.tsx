import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Button } from './Button';
import { DayText } from './DayText';
import { SunArcMark } from './SunArcMark';

export type EmptyStateProps = {
  title: string;
  body: string;
  /** One optional action, for example "Add a plan item". */
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
};

/** Nothing here yet: the sun set low on the right, a title and one line of explanation. */
export function EmptyState({ title, body, actionLabel, onAction, testID }: EmptyStateProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  return (
    <View
      testID={testID}
      style={{
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xl + 4,
        paddingHorizontal: spacing.xxl,
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <SunArcMark />
      <DayText
        variant="cardTitle"
        accessibilityRole="header"
        style={{ textAlign: 'center', marginTop: spacing.xs }}
      >
        {title}
      </DayText>
      <DayText variant="bodyLarge" color="textSecondary" style={{ textAlign: 'center' }}>
        {body}
      </DayText>
      {actionLabel ? (
        <Button
          label={actionLabel}
          variant="secondary"
          size="compact"
          onPress={onAction}
          style={{ marginTop: spacing.xs }}
        />
      ) : null}
    </View>
  );
}
