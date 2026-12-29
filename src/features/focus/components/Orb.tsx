import { memo, useEffect } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from '@/design-system/daylight';
import { getDaylightTokens } from '@/design-system/daylight/tokens';

/**
 * The liquid is painted once (assets/focus). The app only moves the three pictures, so an hour of
 * focus costs almost no battery. Each picture fits its own end, so it can go round forever.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- Metro finds pictures through require. */
const cold: ImageSourcePropType = require('../../../../assets/focus/orb-cold.webp');
const warm: ImageSourcePropType = require('../../../../assets/focus/orb-warm.webp');
const warmBack: ImageSourcePropType = require('../../../../assets/focus/orb-warm-back.webp');
/* eslint-enable @typescript-eslint/no-require-imports */

/** `calm` while working, `slow` is the breathing of the break: 4 seconds in, 4 seconds out. */
export type Breath = 'still' | 'calm' | 'slow';
const BREATH_MS = 4_000;
/** The stage is dark in light mode too, like the coach. */
const { colors } = getDaylightTokens('dark');
const WHITE = '#FFFFFF';
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const soft = (duration: number) => ({ duration, easing: Easing.inOut(Easing.cubic) });

/** One picture, twice in a row, that drifts sideways without an end. */
const Drift = memo(function Drift({
  picture,
  width,
  height,
  seconds,
  back = false,
  still,
}: {
  picture: ImageSourcePropType;
  width: number;
  height: number;
  seconds: number;
  back?: boolean;
  still: boolean;
}) {
  const turn = useSharedValue(0);
  useEffect(() => {
    if (still) return cancelAnimation(turn);
    // Goes on from where it stood.
    const from = turn.value % 1;
    turn.value = from;
    turn.value = withSequence(
      withTiming(1, { duration: seconds * 1000 * (1 - from), easing: Easing.linear }),
      withTiming(0, { duration: 0 }),
      withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1),
    );
    return () => cancelAnimation(turn);
  }, [seconds, still, turn]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -(back ? 1 - turn.value : turn.value) * width }],
  }));
  return (
    <Animated.View style={[{ width: width * 2, height }, style]}>
      {/* One point wider than its place, so no line shows where they meet. */}
      {[0, width].map((left) => (
        <Image
          key={left}
          source={picture}
          fadeDuration={0}
          style={{ position: 'absolute', left, width: width + 1, height }}
        />
      ))}
    </Animated.View>
  );
});

const Glow = memo(function Glow({ size, color, id }: { size: number; color: string; id: string }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0.36" stopColor={color} stopOpacity={0.55} />
          <Stop offset="0.6" stopColor={color} stopOpacity={0.16} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
});

/** What makes a flat circle look like glass: dark edges, a rim of light and one highlight. */
const Glass = memo(function Glass({ size }: { size: number }) {
  const half = size / 2;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="orb-depth" cx="42%" cy="36%" r="66%">
          <Stop offset="0.35" stopColor="#000" stopOpacity={0} />
          <Stop offset="0.8" stopColor="#000" stopOpacity={0.3} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.62} />
        </RadialGradient>
        <RadialGradient id="orb-rim" cx="50%" cy="50%" r="50%">
          <Stop offset="0.86" stopColor={WHITE} stopOpacity={0} />
          <Stop offset="0.97" stopColor={WHITE} stopOpacity={0.3} />
          <Stop offset="1" stopColor={WHITE} stopOpacity={0.55} />
        </RadialGradient>
        <RadialGradient id="orb-shine" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={WHITE} stopOpacity={0.62} />
          <Stop offset="0.35" stopColor={WHITE} stopOpacity={0.24} />
          <Stop offset="1" stopColor={WHITE} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={half} cy={half} r={half} fill="url(#orb-depth)" />
      <Circle cx={half} cy={half} r={half} fill="url(#orb-rim)" />
      <Ellipse
        cx={half * 0.66}
        cy={half * 0.46}
        rx={half * 0.4}
        ry={half * 0.25}
        fill="url(#orb-shine)"
      />
    </Svg>
  );
});

/**
 * The glass ball of Focus. It fills with light while the time passes, and the ring around it shows
 * the same. Only a picture: everything in it is also said in words on the page.
 */
export const Orb = memo(function Orb({
  size,
  fill,
  ring,
  breath,
  quick = false,
  moment = 0,
}: {
  /** The whole picture with its ring. */
  size: number;
  /** 0 is empty, 1 is full. */
  fill: number;
  /** Shows the ring's own light and its bright point. */
  ring: boolean;
  breath: Breath;
  /** While choosing, it follows the finger at once. Otherwise it moves on from second to second. */
  quick?: boolean;
  /** Counts up when something was reached: the ball lights up once. */
  moment?: number;
}) {
  const reduced = useReducedMotion();
  const still = reduced || breath === 'still';
  const ball = size * 0.8;
  const radius = size * 0.48;
  const around = 2 * Math.PI * radius;
  const level = useSharedValue(fill);
  const lit = useSharedValue(ring ? 1 : 0);
  const breathing = useSharedValue(0);
  const flash = useSharedValue(0);
  useEffect(() => {
    level.value = withTiming(
      fill,
      reduced ? { duration: 0 } : quick ? soft(700) : { duration: 1_000, easing: Easing.linear },
    );
  }, [fill, level, quick, reduced]);
  useEffect(() => {
    lit.value = withTiming(ring ? 1 : 0, soft(reduced ? 0 : 500));
  }, [lit, reduced, ring]);
  useEffect(() => {
    if (still) breathing.value = withTiming(0, soft(reduced ? 0 : 600));
    else if (breath === 'slow')
      breathing.value = withSequence(
        withTiming(0, { duration: 1 }),
        withRepeat(withTiming(1, soft(BREATH_MS)), -1, true),
      );
    else breathing.value = withRepeat(withTiming(0.3, soft(BREATH_MS)), -1, true);
    return () => cancelAnimation(breathing);
  }, [breath, breathing, reduced, still]);
  useEffect(() => {
    if (!moment) return;
    flash.value = withSequence(
      withTiming(1, soft(reduced ? 200 : 420)),
      withDelay(200, withTiming(0, soft(1_400))),
    );
  }, [flash, moment, reduced]);

  const whole = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathing.value * 0.05 + (reduced ? 0 : flash.value * 0.06) }],
  }));
  // The pictures are higher than the ball, so there is never a gap below the waves.
  const liquid = useAnimatedStyle(() => ({
    transform: [{ translateY: ball * (1.02 - 1.2 * level.value) }],
  }));
  const coldGlow = useAnimatedStyle(() => ({ opacity: 0.75 * (1 - level.value) }));
  const warmGlow = useAnimatedStyle(() => ({
    opacity: Math.min(1, 0.12 + level.value * 0.55 + flash.value * 0.5),
  }));
  const ringLight = useAnimatedStyle(() => ({ opacity: lit.value }));
  const gone = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - level.value) }));
  const tip = useAnimatedStyle(() => ({ transform: [{ rotate: `${level.value * 360}deg` }] }));

  const glow = size * 1.7;
  const beyond = { position: 'absolute', left: (size - glow) / 2, top: (size - glow) / 2 } as const;
  const wave = { width: ball * 1.8, height: ball * 1.2 };
  const dot = Math.max(9, size * 0.045);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="focus-orb"
      style={{ width: size, height: size }}
    >
      <Animated.View style={[beyond, coldGlow]}>
        <Glow size={glow} color={colors.dusk} id="orb-glow-cold" />
      </Animated.View>
      <Animated.View style={[beyond, warmGlow]}>
        <Glow size={glow} color={colors.accent} id="orb-glow-warm" />
      </Animated.View>
      <Animated.View style={[{ width: size, height: size }, whole]}>
        <View
          style={{
            position: 'absolute',
            left: (size - ball) / 2,
            top: (size - ball) / 2,
            width: ball,
            height: ball,
            borderRadius: ball / 2,
            overflow: 'hidden',
            backgroundColor: colors.duskSoft,
          }}
        >
          <Drift picture={cold} width={ball * 1.5} height={ball} seconds={70} still={still} />
          <Animated.View style={[StyleSheet.absoluteFill, liquid]}>
            <View style={{ position: 'absolute', top: -ball * 0.02, opacity: 0.55 }}>
              <Drift picture={warmBack} {...wave} seconds={17} back still={still} />
            </View>
            <View style={{ position: 'absolute' }}>
              <Drift picture={warm} {...wave} seconds={23} still={still} />
            </View>
          </Animated.View>
          <Glass size={ball} />
        </View>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={WHITE}
            strokeOpacity={0.16}
            strokeWidth={1.5}
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, ringLight]}>
          <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={colors.accentStrong}
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray={[around, around]}
              animatedProps={gone}
            />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center' }, tip]}>
            <View
              style={{
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                marginTop: size / 2 - radius - dot / 2,
                backgroundColor: '#FFE9CF',
                shadowColor: colors.accent,
                shadowOpacity: 1,
                shadowRadius: dot * 0.9,
                shadowOffset: { width: 0, height: 0 },
              }}
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});
