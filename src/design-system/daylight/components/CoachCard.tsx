import React, { useEffect, useRef, useState, type Ref } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { daylightTimingConfig } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { daylightDuration } from '../motion/tokens';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type CoachCardVariant = 'suggestion' | 'learning';

export type CoachCardProps = {
  /**
   * "suggestion" is one next best action. "learning" is the still-learning card: it says what
   * data the Coach needs instead of making a suggestion (Coach rule 7).
   */
  variant?: CoachCardVariant;
  /** Small caps label. Defaults: "COACH · NEXT BEST ACTION" / "COACH · STILL LEARNING". */
  label?: string;
  headline: string;
  /** One line of why. Never invents numbers; the screen supplies true text. */
  reason: string;
  /** A quiet line under the reason, for example "Based on 4 eligible items; 3 remaining." */
  evidenceLine?: string;
  /** The primary action. Leave out when the server did not offer one. */
  actionLabel?: string;
  /** Replaces the spoken name of the action when it differs from the visible words. */
  actionAccessibilityLabel?: string;
  onAction?: () => void;
  /** Reaches the primary action, so the screen can restore focus when you come back. */
  actionButtonRef?: Ref<View>;
  /** A second action beside the first, for example "Type it" next to "Say it". */
  secondaryActionLabel?: string;
  secondaryActionAccessibilityLabel?: string;
  onSecondaryAction?: () => void;
  /** Dims the action, for example offline, when it would save. */
  actionDisabled?: boolean;
  whyLabel?: string;
  onWhy?: () => void;
  notNowLabel?: string;
  onNotNow?: () => void;
  /** Source line at the right, for example "From your plan". Omit to hide. */
  sourceLine?: string;
  testID?: string;
};

type Shown = Pick<CoachCardProps, 'label' | 'headline' | 'reason' | 'actionLabel'>;

const labels: Record<CoachCardVariant, string> = {
  suggestion: 'COACH · NEXT BEST ACTION',
  learning: 'COACH · STILL LEARNING',
};

/**
 * The Coach card. Sits directly below the screen header. One suggestion, one action; the action
 * never saves without the user's tap. When the text changes the old text fades out and the new
 * fades in (320 ms in total, no movement).
 */
export function CoachCard({
  variant = 'suggestion',
  label,
  headline,
  reason,
  evidenceLine,
  actionLabel,
  actionAccessibilityLabel,
  onAction,
  actionButtonRef,
  secondaryActionLabel,
  secondaryActionAccessibilityLabel,
  onSecondaryAction,
  actionDisabled = false,
  whyLabel = 'Why this?',
  onWhy,
  notNowLabel = 'Not now',
  onNotNow,
  sourceLine,
  testID,
}: CoachCardProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes } = daylight;
  const reduced = useReducedMotion();
  const target: Shown = { label: label ?? labels[variant], headline, reason, actionLabel };
  const [shown, setShown] = useState<Shown>(target);
  const opacity = useSharedValue(1);
  const first = useRef(true);

  const same =
    shown.label === target.label &&
    shown.headline === target.headline &&
    shown.reason === target.reason &&
    shown.actionLabel === target.actionLabel;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (same) return;
    const half = (reduced ? daylightDuration.reduced : daylightDuration.gentle) / 2;
    const config = { ...daylightTimingConfig('gentle', reduced), duration: half };
    opacity.value = withTiming(0, config);
    const swap = setTimeout(() => {
      setShown(target);
      opacity.value = withTiming(1, config);
    }, half);
    return () => clearTimeout(swap);
    // `target` is rebuilt every render; its fields are the real dependencies.
  }, [target.label, target.headline, target.reason, target.actionLabel, reduced]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View
      testID={testID}
      style={{
        gap: 9,
        paddingVertical: 16,
        paddingHorizontal: 18,
        borderRadius: radii.coach,
        borderWidth: 1,
        borderColor: colors.coachBorder,
        backgroundColor: colors.coach,
        ...daylight.elevation.coach,
      }}
    >
      <Animated.View style={[{ gap: 9 }, animated]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="sun" size={17} strokeWidth={2} color="accent" />
          <DayText
            variant="overline"
            color="accent"
            accessibilityRole="header"
            style={{ flexShrink: 1 }}
          >
            {shown.label}
          </DayText>
        </View>
        <DayText variant="headline" color="coachText">
          {shown.headline}
        </DayText>
        {shown.reason ? (
          <DayText variant="support" color="coachTextSecondary">
            {shown.reason}
          </DayText>
        ) : null}
        {evidenceLine ? (
          <DayText variant="caption" color="coachTextTertiary" style={{ fontSize: 11 }}>
            {evidenceLine}
          </DayText>
        ) : null}
      </Animated.View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {shown.actionLabel ? (
          <DayPressable
            ref={actionButtonRef}
            accessibilityRole="button"
            accessibilityLabel={actionAccessibilityLabel ?? shown.actionLabel}
            accessibilityState={{ disabled: actionDisabled }}
            disabled={actionDisabled}
            onPress={onAction}
            hitSlop={{ top: 2, bottom: 2 }}
            style={({ pressed }) => ({
              minHeight: sizes.compactButton,
              minWidth: sizes.minTouchTarget,
              paddingHorizontal: 16,
              borderRadius: radii.compactButton,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: actionDisabled ? colors.coachActionDisabled : colors.accent,
              opacity: pressed ? 0.86 : 1,
            })}
          >
            <DayText
              variant="buttonCompact"
              color={actionDisabled ? 'coachTextTertiary' : 'onAccent'}
            >
              {shown.actionLabel}
            </DayText>
          </DayPressable>
        ) : null}
        {secondaryActionLabel ? (
          <DayPressable
            accessibilityRole="button"
            accessibilityLabel={secondaryActionAccessibilityLabel ?? secondaryActionLabel}
            onPress={onSecondaryAction}
            hitSlop={{ top: 2, bottom: 2 }}
            style={({ pressed }) => ({
              minHeight: sizes.compactButton,
              minWidth: sizes.minTouchTarget,
              paddingHorizontal: 16,
              borderRadius: radii.compactButton,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.coachTextTertiary,
              opacity: pressed ? 0.86 : 1,
            })}
          >
            <DayText variant="buttonCompact" color="coachText">
              {secondaryActionLabel}
            </DayText>
          </DayPressable>
        ) : null}
        {onWhy ? (
          <DayPressable
            accessibilityRole="button"
            accessibilityLabel={whyLabel}
            onPress={onWhy}
            hitSlop={{ top: 2, bottom: 2 }}
            style={{
              minHeight: sizes.compactButton,
              minWidth: sizes.minTouchTarget,
              paddingHorizontal: 10,
              justifyContent: 'center',
            }}
          >
            <DayText variant="link" color="coachTextSecondary">
              {whyLabel}
            </DayText>
          </DayPressable>
        ) : null}
        {onNotNow ? (
          <DayPressable
            accessibilityRole="button"
            accessibilityLabel={notNowLabel}
            onPress={onNotNow}
            hitSlop={{ top: 2, bottom: 2 }}
            style={{
              minHeight: sizes.compactButton,
              minWidth: sizes.minTouchTarget,
              paddingHorizontal: 10,
              justifyContent: 'center',
            }}
          >
            <DayText variant="link" color="coachTextSecondary">
              {notNowLabel}
            </DayText>
          </DayPressable>
        ) : null}
        {sourceLine ? (
          <DayText
            variant="caption"
            color="coachTextTertiary"
            style={{
              marginLeft: 'auto',
              fontFamily: daylight.type.support.fontFamily,
              fontSize: 11,
            }}
          >
            {sourceLine}
          </DayText>
        ) : null}
      </View>
    </View>
  );
}
