import React, { useEffect, type Ref } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { daylightTimingConfig } from '../motion/animation';
import { useReducedMotion } from '../motion/hooks';
import { daylightDuration } from '../motion/tokens';
import { daylightArcDuskStartMinutes } from '../tokens';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';
import { GlassCard } from './GlassCard';
import { arcLength, arcPath, arcPoint, dayProgress, sunArc } from './sunArc';

export type DayArcItemState = 'done' | 'priority' | 'upcoming';
export type DayArcItem = {
  /** Minutes after midnight. Items with no time are not drawn. */
  minutes: number;
  state: DayArcItemState;
};

export type DaySummaryProps = {
  /** Whole percent, from the app's score. The component shows it and never computes it. */
  scorePercent: number | null;
  scoreLabel?: string;
  /** Now, in minutes after midnight in the user's time zone. Moves the sun. */
  nowMinutes: number;
  /** Dots on the arc: green done, strong accent priority, grey to come. */
  items?: DayArcItem[];
  /** For example "Win: Deep work done". Hidden when empty. */
  winText?: string;
  /** For example "1 of 4". */
  winCount?: string;
  /** "success" shows a green check; "neutral" a quiet grey one (nothing completed yet). */
  winTone?: 'success' | 'neutral';
  /** Text shown instead of the number when there is no score, for example "No score yet". */
  noScoreText?: string;
  /** A link-styled end of the footer line, for example "View breakdown →". */
  footerLinkText?: string;
  /** Draw the arc fill in over 600 ms. Use on the first open of the day. */
  animateDraw?: boolean;
  /** Opens the score breakdown. Without it the card is not a button. */
  onPress?: () => void;
  /** Reaches the card's pressable, so the screen can restore focus when the sheet closes. */
  pressableRef?: Ref<View>;
  accessibilityLabel?: string;
  testID?: string;
  /** Layered Glass: frosted card, larger score number and a soft glow under the arc. */
  glass?: boolean;
};

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Today's score on the left, the day's sun arc on the right, and a wins line below. The arc fill
 * is accent until 5 PM and dusk after. The sun sits where the day is now.
 */
export function DaySummary({
  scorePercent,
  scoreLabel = 'Today’s score',
  nowMinutes,
  items = [],
  winText,
  winCount,
  winTone = 'success',
  noScoreText = 'No score yet',
  footerLinkText,
  animateDraw = false,
  onPress,
  pressableRef,
  accessibilityLabel,
  testID,
  glass = false,
}: DaySummaryProps) {
  const { daylight } = useTheme();
  const { colors, radii } = daylight;
  const reduced = useReducedMotion();
  const evening = nowMinutes >= daylightArcDuskStartMinutes;
  const arcColor = evening ? colors.dusk : colors.accent;
  const t = dayProgress(nowMinutes);
  const fillLength = Math.max(arcLength(t), 1);
  const draw = useSharedValue(animateDraw ? 0 : 1);

  useEffect(() => {
    if (!animateDraw) {
      draw.value = 1;
      return;
    }
    draw.value = 0;
    draw.value = withTiming(1, {
      ...daylightTimingConfig('standard', reduced),
      duration: reduced ? daylightDuration.reduced : daylightDuration.arcDraw,
    });
  }, [animateDraw, reduced, draw]);

  const fillProps = useAnimatedProps(() => ({
    strokeDashoffset: reduced ? 0 : fillLength * (1 - draw.value),
    strokeOpacity: reduced ? draw.value : 1,
  }));
  const sunProps = useAnimatedProps(() => {
    const point = arcPoint(reduced ? t : t * draw.value);
    return { cx: point.x, cy: point.y, opacity: reduced ? draw.value : 1 };
  });

  const dotColor: Record<DayArcItemState, string> = {
    done: colors.success,
    priority: colors.accentStrong,
    upcoming: colors.circleRing,
  };
  const label =
    accessibilityLabel ??
    `View score breakdown, ${scorePercent === null ? 'no score yet' : `${scorePercent} percent`}`;

  const content = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ minWidth: 74 }}>
          {scorePercent === null ? (
            <DayText variant="cardTitle">{noScoreText}</DayText>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
<<<<<<< HEAD
              <DayText
                variant="metric"
                style={glass ? { fontSize: 46, lineHeight: 50, letterSpacing: -0.92 } : undefined}
              >
                {scorePercent}
              </DayText>
=======
              <DayText variant="metric">{scorePercent}</DayText>
>>>>>>> origin/develop
              <DayText variant="heading" style={{ lineHeight: 28, fontSize: 18 }}>
                %
              </DayText>
            </View>
          )}
          <DayText variant="caption" color="textSecondary" style={{ marginTop: 4, fontSize: 11 }}>
            {scoreLabel}
          </DayText>
        </View>
        <View
          style={{ flex: 1 }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Svg
            width="100%"
            height={58}
            viewBox={`0 0 ${sunArc.width} ${sunArc.height}`}
            style={{ overflow: 'visible' }}
          >
            <Path
              d={arcPath(1)}
              fill="none"
              stroke={colors.track}
              strokeWidth={5}
              strokeLinecap="round"
            />
            {glass && t > 0 ? (
              <Path
                d={arcPath(t)}
                fill="none"
                stroke={arcColor}
                strokeOpacity={0.3}
                strokeWidth={15}
                strokeLinecap="round"
              />
            ) : null}
            {t > 0 ? (
              <AnimatedPath
                d={arcPath(t)}
                fill="none"
                stroke={arcColor}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={[fillLength, fillLength]}
                animatedProps={fillProps}
              />
            ) : null}
            {items.map((item, index) => {
              const point = arcPoint(dayProgress(item.minutes));
              return (
                <Circle
                  key={`${item.minutes}-${index}`}
                  cx={point.x}
                  cy={point.y}
                  r={4}
                  fill={dotColor[item.state]}
                />
              );
            })}
            <AnimatedCircle
              r={9}
              fill={arcColor}
              stroke={colors.surface}
              strokeWidth={3}
              animatedProps={sunProps}
            />
          </Svg>
        </View>
      </View>
      {winText ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 8,
            rowGap: 4,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            paddingTop: 8,
          }}
        >
          <Icon
            name="check"
            size={14}
            strokeWidth={2.6}
            color={winTone === 'success' ? 'success' : 'textTertiary'}
          />
          <DayText
            variant="caption"
            color={winTone === 'success' ? 'success' : 'textSecondary'}
            style={{ flexShrink: 1 }}
          >
            {winText}
          </DayText>
          {footerLinkText ? (
            <DayText
              variant="caption"
              color="accentStrong"
              style={{
                marginLeft: 'auto',
                flexShrink: 1,
                fontFamily: daylight.type.tab.fontFamily,
              }}
            >
              {footerLinkText}
            </DayText>
          ) : null}
          {winCount ? (
            <DayText
              variant="caption"
              color="textSecondary"
              style={{ marginLeft: 'auto', fontFamily: daylight.type.support.fontFamily }}
            >
              {winCount}
            </DayText>
          ) : null}
        </View>
      ) : null}
    </>
  );

  const box = {
    gap: 8,
    paddingTop: 13,
    paddingBottom: 13,
    paddingHorizontal: 16,
    borderRadius: radii.summary,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  };
  if (glass) {
    const inner = { gap: 8, paddingTop: 13, paddingBottom: 13, paddingHorizontal: 16 };
    const text = `${scoreLabel}, ${scorePercent} percent${winText ? `. ${winText}${winCount ? `, ${winCount}` : ''}` : ''}`;
    return (
      <GlassCard radius={radii.summary} testID={testID}>
        {onPress ? (
          <DayPressable
            ref={pressableRef}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [inner, { opacity: pressed ? 0.9 : 1 }]}
          >
            {content}
          </DayPressable>
        ) : (
          <View accessible accessibilityLabel={text} style={inner}>
            {content}
          </View>
        )}
      </GlassCard>
    );
  }
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={`${scoreLabel}, ${scorePercent} percent${winText ? `. ${winText}${winCount ? `, ${winCount}` : ''}` : ''}`}
        testID={testID}
        style={box}
      >
        {content}
      </View>
    );
  }
  return (
    <DayPressable
      ref={pressableRef}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [box, { opacity: pressed ? 0.9 : 1 }]}
    >
      {content}
    </DayPressable>
  );
}
