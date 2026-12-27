import { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { dropArt, waterBlue } from '../art';
import { POUR_MS } from '../logic/timing';

export type DropPose = 'asleep' | 'idle' | 'pouring' | 'happy' | 'surprised' | 'dancing';

const BOX = 52;
const ease = Easing.inOut(Easing.quad);
const sparks = [
  { x: -22, y: -16 },
  { x: -12, y: -26 },
  { x: 4, y: -30 },
  { x: 16, y: -24 },
  { x: 24, y: -12 },
];

function Face({ pose }: { pose: DropPose }) {
  const happy = pose === 'happy' || pose === 'dancing';
  const line = {
    fill: 'none',
    stroke: dropArt.face,
    strokeWidth: 1.5,
    strokeLinecap: 'round',
  } as const;
  return (
    <G>
      <Ellipse cx={-9} cy={8} rx={2.5} ry={1.5} fill={dropArt.cheek} opacity={0.6} />
      <Ellipse cx={8} cy={8} rx={2.5} ry={1.5} fill={dropArt.cheek} opacity={0.6} />
      {pose === 'asleep' ? (
        <Path d="M-7.4 3.6Q-5.2 5.6 -3 3.6M2 3.6Q4.2 5.6 6.4 3.6M-1.8 9H.8" {...line} />
      ) : happy ? (
        <>
          <Path d="M-7.4 4.6Q-5.2 1.8 -3 4.6M2 4.6Q4.2 1.8 6.4 4.6" {...line} />
          <Path d="M-3.6 7.8Q-.5 13.4 2.6 7.8Z" fill={dropArt.face} />
        </>
      ) : (
        <>
          <Ellipse cx={-5.2} cy={3.6} rx={2.1} ry={2.9} fill={dropArt.face} />
          <Ellipse cx={4.2} cy={3.6} rx={2.1} ry={2.9} fill={dropArt.face} />
          <Circle cx={-5.8} cy={2.5} r={0.8} fill={waterBlue.surfaceLight} />
          <Circle cx={3.6} cy={2.5} r={0.8} fill={waterBlue.surfaceLight} />
          {pose === 'surprised' ? (
            <Circle cx={-0.5} cy={9.6} r={1.8} fill={dropArt.face} />
          ) : (
            <Path d="M-3 8.6Q-.5 11 2 8.6" {...line} />
          )}
        </>
      )}
    </G>
  );
}

function Spark({
  at,
  index,
  burst,
  scale,
}: {
  at: { x: number; y: number };
  index: number;
  burst: SharedValue<number>;
  scale: number;
}) {
  const size = (4 + (index % 2) * 1.4) * scale;
  const style = useAnimatedStyle(() => ({
    opacity: burst.value === 0 ? 0 : 1 - burst.value,
    transform: [
      { translateX: at.x * scale * burst.value },
      { translateY: (at.y * burst.value - 8) * scale },
    ],
  }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: (BOX * scale - size) / 2,
          top: (BOX * scale - size) / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: index % 2 ? dropArt.spark : waterBlue.middle,
        },
        style,
      ]}
    />
  );
}

/**
 * The water drop: it floats beside a glass, tilts its jug to pour, and shows how it feels. `x` and
 * `y` are its middle, in points. With Reduce Motion it holds still and only the face changes.
 */
export function DropCharacter({
  x,
  y,
  scale,
  flipped,
  pose,
  quick,
  floating,
  reduced,
}: {
  x: number;
  y: number;
  /** Points for one drawing unit. */
  scale: number;
  /** Stands on the left of the glass and pours to the right. */
  flipped: boolean;
  pose: DropPose;
  quick: boolean;
  /** Bobs in the air. Off while Today is not on screen. */
  floating: boolean;
  reduced: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const left = useSharedValue(x);
  const top = useSharedValue(y);
  const float = useSharedValue(0);
  const tilt = useSharedValue(0);
  const jump = useSharedValue(0);
  const sway = useSharedValue(0);
  const burst = useSharedValue(0);
  useEffect(() => {
    const move = {
      duration: quick ? POUR_MS.flyQuick : POUR_MS.fly,
      easing: Easing.bezier(0.4, 0.1, 0.3, 1.1),
    };
    left.value = reduced ? x : withTiming(x, move);
    top.value = reduced ? y : withTiming(y, move);
  }, [left, quick, reduced, top, x, y]);
  useEffect(() => {
    if (!floating || reduced) {
      cancelAnimation(float);
      float.value = 0;
      return;
    }
    float.value = withRepeat(withTiming(1, { duration: 1_400, easing: ease }), -1, true);
    return () => cancelAnimation(float);
  }, [float, floating, reduced]);
  useEffect(() => {
    const still = reduced ? 0 : 1;
    tilt.value = withTiming(pose === 'pouring' ? still : 0, { duration: 260, easing: ease });
    cancelAnimation(jump);
    cancelAnimation(sway);
    jump.value = 0;
    sway.value = 0;
    burst.value = 0;
    if (reduced) return;
    const hop = (duration: number) =>
      withSequence(
        withTiming(1, { duration: duration / 2, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: duration / 2, easing: Easing.in(Easing.quad) }),
      );
    if (pose === 'happy') {
      jump.value = hop(480);
      burst.value = withTiming(1, { duration: 750, easing: Easing.out(Easing.quad) });
    }
    if (pose === 'dancing') {
      jump.value = withRepeat(hop(500), 5);
      sway.value = withRepeat(
        withSequence(
          withTiming(-1, { duration: 125 }),
          withTiming(1, { duration: 250 }),
          withTiming(0, { duration: 125 }),
        ),
        5,
      );
      burst.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 800, easing: Easing.out(Easing.quad) }),
          withDelay(60, withTiming(0, { duration: 0 })),
        ),
        3,
      );
    }
  }, [burst, jump, pose, reduced, sway, tilt]);

  const half = (BOX * scale) / 2;
  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: left.value - half }, { translateY: top.value - half }],
  }));
  const body = useAnimatedStyle(() => ({
    transform: [
      { translateY: (-3 * float.value - 8 * jump.value) * scale },
      { rotate: `${sway.value * 14}deg` },
      { scaleX: 1 - 0.025 * float.value },
      { scaleY: 1 + 0.03 * float.value },
    ],
  }));
  const jug = useAnimatedStyle(() => ({ transform: [{ rotate: `${-66 * tilt.value}deg` }] }));
  const hand = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * jump.value * scale }],
  }));
  /** A drawing that turns around its own middle, placed at a point of the character. */
  const part = (cx: number, cy: number, size: number) => ({
    position: 'absolute' as const,
    left: half + (cx - size / 2) * scale,
    top: half + (cy - size / 2) * scale,
    width: size * scale,
    height: size * scale,
  });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`water-drop-${pose}`}
      style={[{ position: 'absolute', left: 0, top: 0, width: half * 2, height: half * 2 }, place]}
    >
      <View style={{ flex: 1, transform: [{ scaleX: flipped ? -1 : 1 }] }}>
        {reduced
          ? null
          : sparks.map((at, index) => (
              <Spark key={index} at={at} index={index} burst={burst} scale={scale} />
            ))}
        <Animated.View style={[{ flex: 1 }, body]}>
          <Animated.View style={[part(16, 4, 20), hand]}>
            <Svg width="100%" height="100%" viewBox="6 -6 20 20">
              <Path
                d="M12 8Q19 9 19.5 3"
                fill="none"
                stroke={dropArt.arm}
                strokeWidth={3.6}
                strokeLinecap="round"
              />
              <Circle cx={19.6} cy={2} r={3.1} fill={dropArt.hand} />
            </Svg>
          </Animated.View>
          <View style={part(0, 0, BOX)}>
            <Svg width="100%" height="100%" viewBox={`${-BOX / 2} ${-BOX / 2} ${BOX} ${BOX}`}>
              <Defs>
                <RadialGradient id={`${id}drop`} cx="0.36" cy="0.42" r="0.72" fx="0.36" fy="0.42">
                  <Stop offset="0" stopColor={dropArt.light} />
                  <Stop offset="0.3" stopColor={dropArt.sky} />
                  <Stop offset="0.68" stopColor={dropArt.body} />
                  <Stop offset="1" stopColor={dropArt.edge} />
                </RadialGradient>
              </Defs>
              <Path
                d="M0 -21C3 -12 15.5 -5 15.5 5.5A15.5 14.5 0 0 1 -15.5 5.5C-15.5 -5 -3 -12 0 -21Z"
                fill={`url(#${id}drop)`}
              />
              <Path
                d="M-10 13A12.5 11 0 0 0 11.5 10"
                fill="none"
                stroke={dropArt.rim}
                strokeWidth={1.7}
                strokeLinecap="round"
                opacity={0.8}
              />
              <G rotation={-48} origin="-6.4, -5.6">
                <Ellipse cx={-6.4} cy={-5.6} rx={3.1} ry={1.9} fill="white" opacity={0.95} />
              </G>
              <Face pose={pose} />
            </Svg>
          </View>
          <Animated.View style={[part(-17, 3, 44), jug]}>
            <Svg width="100%" height="100%" viewBox="-22 -22 44 44">
              <Path
                d="M-3 -5Q4 -5 3 1Q2 6 -4 5"
                fill="none"
                stroke={dropArt.jugLine}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Path
                d="M-18.5 -9.5L-3.4 -8.5L-4.4 7.6Q-5 9 -10.4 9Q-15.2 9 -15.8 7.6Z"
                fill={dropArt.jug}
                stroke={dropArt.jugLine}
                strokeWidth={1.1}
                strokeLinejoin="round"
              />
              <Path
                d="M-16.6 -3L-4 -3L-4.7 7Q-5.4 8.2 -10.4 8.2Q-14.8 8.2 -15.4 7Z"
                fill={waterBlue.stream}
              />
              <Path
                d="M-14 -6L-13 5"
                stroke="white"
                strokeWidth={1.5}
                strokeLinecap="round"
                opacity={0.85}
              />
              <Circle cx={1.6} cy={1} r={3.2} fill={dropArt.hand} />
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
