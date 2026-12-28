import { useEffect, useId, useRef, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { DayPressable, DayText, Icon, useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';
import { STAGE_GLOW, calmStage } from '../art';
import type { CoachAction, CoachWords } from '../logic/coach';

const RADIUS = 30;

/** The one card at the top of Today: what now, why, and one clear button. */
export function CoachStage({
  words,
  onAction,
  onWhy,
  stageRef,
}: {
  words: CoachWords;
  onAction: (action: CoachAction) => void;
  onWhy: () => void;
  stageRef?: Ref<View>;
}) {
  const { daylight } = useTheme();
  const { colors, layered } = daylight;
  return (
    <View
      ref={stageRef}
      collapsable={false}
      testID="coach-stage"
      style={{
        borderRadius: RADIUS,
        backgroundColor: words.calm ? calmStage.gradient[1] : layered.coachGradient[1],
        ...layered.shadows.coach,
      }}
    >
      <StageLight calm={Boolean(words.calm)} />
      <View style={{ paddingTop: 16, paddingHorizontal: 18, paddingBottom: 18, gap: 14 }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              minHeight: 32,
              paddingLeft: 10,
              paddingRight: 13,
              borderRadius: 17,
              backgroundColor: 'rgba(12,16,28,0.34)',
            }}
          >
            <Icon name={words.icon} size={17} color="coachText" />
            <DayText variant="label" color="coachText" style={{ fontSize: 14 }}>
              {words.label}
            </DayText>
          </View>
          <DayPressable
            accessibilityRole="button"
            accessibilityLabel="Why this?"
            onPress={onWhy}
            style={({ pressed }) => ({
              minHeight: 44,
              paddingHorizontal: 6,
              marginVertical: -6,
              justifyContent: 'center',
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <DayText variant="label" color="coachText" style={{ fontSize: 14 }}>
              Why this?
            </DayText>
          </DayPressable>
        </View>
        {/* A new card is a new view, so its words rise. */}
        <Words key={`${words.about ?? ''}|${words.label}|${words.title}`} words={words} />
        {words.buttons.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
            {words.buttons.map((button, index) => (
              <Touch
                key={button.label}
                accessibilityRole="button"
                accessibilityLabel={button.label}
                onPress={() => onAction(button.action)}
                radius={27}
                glow={index === 0 ? 'dark' : 'light'}
                outerStyle={{ flexGrow: index === 0 ? 1.4 : 1, flexBasis: 'auto' }}
                style={{
                  minHeight: 54,
                  paddingVertical: 10,
                  paddingHorizontal: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: index === 0 ? colors.accent : 'rgba(255,255,255,0.17)',
                }}
              >
                <DayText
                  variant="button"
                  color={index === 0 ? 'onAccent' : 'coachText'}
                  style={{ textAlign: 'center' }}
                >
                  {button.label}
                </DayText>
              </Touch>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Words({ words }: { words: CoachWords }) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const shown = useSharedValue(0);
  const start = useRef(reduced);
  useEffect(() => {
    shown.value = withDelay(
      start.current ? 0 : 90,
      withTiming(1, { duration: start.current ? 150 : 480, easing: Easing.out(Easing.cubic) }),
    );
  }, [shown]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: reduced ? 0 : (1 - shown.value) * 16 }],
  }));
  return (
    <Animated.View style={[{ gap: 5 }, style]}>
      <DayText
        variant="title"
        color="coachText"
        accessibilityRole="header"
        style={{
          fontFamily: daylight.type.title.fontFamily,
          fontSize: words.title.length > 48 ? 22 : 27,
          lineHeight: words.title.length > 48 ? 28 : 33,
        }}
      >
        {words.title}
      </DayText>
      <DayText variant="bodyLarge" color="coachTextSecondary">
        {words.text}
      </DayText>
    </Animated.View>
  );
}

function StageLight({ calm }: { calm: boolean }) {
  const { colors, layered } = useTheme().daylight;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [top, bottom] = calm ? calmStage.gradient : layered.coachGradient;
  const glow = calm ? calmStage.glow : colors.accent;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { borderRadius: RADIUS, overflow: 'hidden' }]}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}fill`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset={0} stopColor={top} />
            <Stop offset={1} stopColor={bottom} />
          </LinearGradient>
          <RadialGradient id={`${id}glow`} cx="100%" cy="0%" rx="80%" ry="80%" fx="100%" fy="0%">
            <Stop offset={0} stopColor={glow} stopOpacity={STAGE_GLOW} />
            <Stop offset={1} stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}fill)`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}glow)`} />
      </Svg>
    </View>
  );
}
