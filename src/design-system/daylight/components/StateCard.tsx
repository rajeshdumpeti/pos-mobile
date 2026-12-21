import React from 'react';
import { Platform, View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { Icon, type DaylightIconName } from '../icons';
import { Button } from './Button';
import { DayText } from './DayText';

export type StateCardTone = 'error' | 'notice';

export type StateCardProps = {
  /** Error is a red tile with a refresh icon; notice is a dusk tile with a clock icon. */
  tone?: StateCardTone;
  icon?: DaylightIconName;
  title: string;
  body: string;
  /** The one action, for example "Retry Today". Leave out for a card with no action. */
  actionLabel?: string;
  onAction?: () => void;
  /** Primary is ink; secondary is outlined. Default primary for errors, secondary for notices. */
  actionVariant?: 'primary' | 'secondary';
  /** The whole line, for example "Support ID: 7f3a-91c2". Supplied by the screen; hidden if absent. */
  referenceText?: string;
  testID?: string;
};

/**
 * A screen-level problem: a tinted icon, a title, data-safe copy, one action and, for failures
 * that carry one, the support reference. Errors are announced when they appear.
 */
export function StateCard({
  tone = 'error',
  icon,
  title,
  body,
  actionLabel,
  onAction,
  actionVariant,
  referenceText,
  testID,
}: StateCardProps) {
  const { daylight } = useTheme();
  const { colors, radii, spacing } = daylight;
  const error = tone === 'error';
  return (
    <View
      testID={testID}
      accessibilityRole={error ? 'alert' : undefined}
      style={{
        gap: 14,
        padding: spacing.xl - 1,
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: error ? colors.dangerSoft : colors.duskSoft,
        }}
      >
        <Icon
          name={icon ?? (error ? 'refresh' : 'clock')}
          size={24}
          color={error ? 'danger' : 'dusk'}
        />
      </View>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      <DayText variant="bodyLarge" color="textSecondary">
        {body}
      </DayText>
      {actionLabel ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant={actionVariant ?? (error ? 'primary' : 'secondary')}
        />
      ) : null}
      {referenceText ? (
        <DayText
          variant="caption"
          color="textSecondary"
          selectable
          style={{
            fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
            fontWeight: '400',
          }}
        >
          {referenceText}
        </DayText>
      ) : null}
    </View>
  );
}
