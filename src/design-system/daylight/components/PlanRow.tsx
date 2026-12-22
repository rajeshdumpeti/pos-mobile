import React, { useEffect } from 'react';
import type { Ref } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { daylightTimingConfig } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { daylightDuration } from '../motion/tokens';
import type { DaylightColorToken } from '../tokens';
import { Icon } from '../icons';
import { CompletionCircle } from './CompletionCircle';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type PlanRowWhen = 'now' | 'next' | 'later';

export type PlanRowProps = {
  title: string;
  /** Time line, for example "2:00 PM · 90 min". Supplied by the screen; never invented here. */
  meta: string;
  /** NOW / NEXT / LATER tag. Hidden for done rows. */
  when?: PlanRowWhen;
  /** Words for the tag. Defaults to NOW / NEXT / LATER. */
  whenLabels?: Record<PlanRowWhen, string>;
  priority?: boolean;
  /** Layered Glass list row: the time on the right, for example "3:00 PM" or "Anytime". */
  trailing?: string;
  /** Layered Glass list row: the small line under the title, for example "Now · Priority". */
  subtitle?: string;
  /**
   * The Today list look: 62 high, a small star after the title for a priority (decorative: the
   * spoken name carries "Priority"), the time 15 semibold, no divider.
   */
  card?: boolean;
  starred?: boolean;
  /** The one lifted row of the Today list: an accentSoft rounded fill. */
  emphasis?: boolean;
  done?: boolean;
  /** Glow accent-soft and fade over 1.2 s, for a row that was just added. */
  highlighted?: boolean;
  /** Complete. Leave out while the item cannot be completed. */
  onComplete?: () => void;
  /** Completion is in progress: the circle shows a spinner and ignores taps. */
  completing?: boolean;
  /** A third, quieter line under the meta, for example "Ends 10:00 AM". */
  detail?: string;
  /** Open the item. */
  onPress?: () => void;
  completeLabel?: string;
  /** Replaces the spoken name of the row body, for example "View Run, NEXT". */
  accessibilityLabel?: string;
  /** The row cannot be opened (the server did not list its action). */
  disabled?: boolean;
  /** Reaches the row's pressable, so the screen can restore focus when you come back. */
  pressableRef?: Ref<View>;
  /** Draw the hairline under the row. Default true. */
  divider?: boolean;
  testID?: string;
  /** Layered Glass: the row sits inside a glass card (side padding, soft divider). */
  glass?: boolean;
};

const defaultWhenLabels: Record<PlanRowWhen, string> = { now: 'NOW', next: 'NEXT', later: 'LATER' };
const whenColor: Record<PlanRowWhen, DaylightColorToken> = {
  now: 'accentStrong',
  next: 'textSecondary',
  later: 'textTertiary',
};

/** One row on Today: 44 pt completion circle, title, meta line and a NOW / NEXT / LATER tag. */
export function PlanRow({
  title,
  meta,
  when,
  whenLabels = defaultWhenLabels,
  priority = false,
  trailing,
  subtitle,
  card = false,
  starred = false,
  emphasis = false,
  done = false,
  highlighted = false,
  onComplete,
  completing = false,
  detail,
  onPress,
  completeLabel,
  accessibilityLabel,
  disabled = false,
  pressableRef,
  divider = true,
  testID,
  glass = false,
}: PlanRowProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes, layered } = daylight;
  const { fontScale } = useWindowDimensions();
  // With very large text the time moves under the title instead of squeezing it.
  const stackTime = fontScale > 1.4;
  const reduced = useReducedMotion();
  const glow = useSharedValue(0);

  useEffect(() => {
    if (!highlighted) return;
    glow.value = 1;
    glow.value = withTiming(0, {
      ...daylightTimingConfig('quick', reduced),
      duration: reduced ? daylightDuration.reduced : daylightDuration.highlightFade,
    });
  }, [highlighted, reduced, glow]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  const tag = !done && when ? whenLabels[when] : undefined;
  const spoken = [
    title,
    meta,
    done ? 'Completed' : undefined,
    priority ? 'Priority' : undefined,
    tag,
  ]
    .filter(Boolean)
    .join(', ');
  const listTitle = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <DayText
        variant="label"
        color={done ? 'textSecondary' : 'textPrimary'}
        style={[
          { fontSize: 16, lineHeight: 21, flexShrink: 1 },
          done ? { textDecorationLine: 'line-through' } : null,
        ]}
      >
        {title}
      </DayText>
      {card && starred && !done ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="plan-row-star"
        >
          <Icon name="star" size={14} color="accentStrong" strokeWidth={2} />
        </View>
      ) : null}
    </View>
  );
  const listSub = subtitle ? (
    <DayText variant="support" color={done ? 'textSecondary' : 'accentStrong'}>
      {subtitle}
    </DayText>
  ) : null;
  const listTime = trailing ? (
    <DayText
      variant="label"
      color={card ? 'textPrimary' : 'textSecondary'}
      style={{
        fontSize: card ? 15 : 14,
        lineHeight: card ? 20 : 19,
        flexShrink: 0,
        textAlign: stackTime ? 'left' : 'right',
        ...(stackTime ? null : { maxWidth: '42%' }),
      }}
    >
      {trailing}
    </DayText>
  ) : null;
  const listBody = stackTime ? (
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      {listTitle}
      {listSub}
      {listTime}
    </View>
  ) : (
    <>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        {listTitle}
        {listSub}
      </View>
      {listTime}
    </>
  );
  const body = glass ? (
    listBody
  ) : (
    <>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <DayText
          variant="label"
          color={done ? 'textSecondary' : 'textPrimary'}
          style={done ? { textDecorationLine: 'line-through' } : undefined}
        >
          {title}
        </DayText>
        <DayText variant="caption" color={priority && !done ? 'accentStrong' : 'textSecondary'}>
          {meta}
        </DayText>
        {detail ? (
          <DayText variant="caption" color="textTertiary">
            {detail}
          </DayText>
        ) : null}
      </View>
      {tag && when ? (
        <DayText variant="tag" color={whenColor[when]}>
          {tag}
        </DayText>
      ) : null}
    </>
  );
  const bodyStyle = {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    minHeight: glass ? (card ? 54 : 50) : sizes.minTouchTarget,
  };

  return (
    <View
      testID={testID}
      style={{
        minHeight: glass ? (card ? 62 : 58) : undefined,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
        paddingHorizontal: glass ? 14 : 0,
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: glass ? layered.divider : colors.border,
        ...(emphasis ? { backgroundColor: colors.accentSoft, borderRadius: 19 } : null),
      }}
    >
      {emphasis ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="plan-row-emphasis"
        />
      ) : null}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: -8,
            right: -8,
            borderRadius: radii.row,
            backgroundColor: colors.accentSoft,
          },
          glowStyle,
        ]}
      />
      <CompletionCircle
        done={done}
        priority={priority}
        onToggle={onComplete}
        pending={completing}
        accessibilityLabel={done ? `${title}, completed` : (completeLabel ?? `Complete ${title}`)}
      />
      {onPress ? (
        <DayPressable
          ref={pressableRef}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? spoken}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={bodyStyle}
        >
          {body}
        </DayPressable>
      ) : (
        <View accessible accessibilityLabel={accessibilityLabel ?? spoken} style={bodyStyle}>
          {body}
        </View>
      )}
    </View>
  );
}
