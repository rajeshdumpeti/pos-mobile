import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { daylightTimingConfig } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { daylightDuration } from '../motion/tokens';
import type { DaylightColorToken } from '../tokens';
import { CompletionCircle } from './CompletionCircle';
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
  done?: boolean;
  /** Glow accent-soft and fade over 1.2 s, for a row that was just added. */
  highlighted?: boolean;
  /** Complete. Leave out while the item cannot be completed. */
  onComplete?: () => void;
  /** Open the item. */
  onPress?: () => void;
  completeLabel?: string;
  /** Draw the hairline under the row. Default true. */
  divider?: boolean;
  testID?: string;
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
  done = false,
  highlighted = false,
  onComplete,
  onPress,
  completeLabel,
  divider = true,
  testID,
}: PlanRowProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes } = daylight;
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
  const body = (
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
      </View>
      {tag && when ? (
        <DayText variant="tag" color={whenColor[when]} maxFontSizeMultiplier={1.5}>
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
    minHeight: sizes.minTouchTarget,
  };

  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: colors.border,
      }}
    >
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
        accessibilityLabel={done ? `${title}, completed` : (completeLabel ?? `Complete ${title}`)}
      />
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          onPress={onPress}
          style={bodyStyle}
        >
          {body}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={spoken} style={bodyStyle}>
          {body}
        </View>
      )}
    </View>
  );
}
