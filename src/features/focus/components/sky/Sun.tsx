import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from 'react-native-svg';
import { sky as art } from '../../art';
import { NightLayer } from './Backdrop';
import { PICK_RAYS, evenAngle, rayWidth, slotAngle, type Sky } from './geometry';

type Night = SharedValue<number>;
/** `calm` while working, `slow` is the breathing of the break: 4 seconds in, 4 seconds out. */
export type Breath = 'still' | 'calm' | 'slow';
export const BREATH_MS = 4_000;
const soft = (duration: number) => ({ duration, easing: Easing.inOut(Easing.cubic) });

const Ray = memo(function Ray({
  sky,
  length,
  slot,
  even,
  thick,
  spread,
  reduced,
}: {
  sky: Sky;
  /** 0 to 1. */
  length: number;
  slot: number;
  even: number;
  thick: number;
  spread: SharedValue<number>;
  reduced: boolean;
}) {
  const long = useSharedValue(length);
  const turned = useSharedValue(even);
  useEffect(() => {
    long.value = withTiming(length, {
      duration: reduced ? 0 : 520,
      easing: Easing.out(Easing.cubic),
    });
  }, [length, long, reduced]);
  useEffect(() => {
    turned.value = withTiming(even, soft(reduced ? 0 : 600));
  }, [even, reduced, turned]);
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${slot + (turned.value - slot) * spread.value}deg` }],
  }));
  const grow = useAnimatedStyle(() => ({
    height: Math.max(0, sky.ray * long.value),
    opacity: Math.min(1, long.value * 4),
  }));
  return (
    <Animated.View style={[{ position: 'absolute', width: 0, height: 0 }, turn]}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            bottom: sky.inner,
            left: -thick / 2,
            width: thick,
            borderRadius: thick / 2,
            backgroundColor: art.ray,
          },
          grow,
        ]}
      />
    </Animated.View>
  );
});

/** The short marks behind the rays while someone chooses the minutes. */
const Marks = memo(function Marks({ sky }: { sky: Sky }) {
  const size = (sky.inner + sky.ray) * 2;
  const middle = size / 2;
  return (
    <Svg width={size} height={size} style={{ position: 'absolute', left: -middle, top: -middle }}>
      {Array.from({ length: PICK_RAYS }, (_, index) => {
        const angle = (slotAngle(index) / 180) * Math.PI;
        const [x, y] = [Math.sin(angle), -Math.cos(angle)];
        const end = sky.inner + sky.ray * 0.3;
        return (
          <Line
            key={index}
            x1={middle + x * sky.inner}
            y1={middle + y * sky.inner}
            x2={middle + x * end}
            y2={middle + y * end}
            stroke={art.white}
            strokeOpacity={0.3}
            strokeWidth={rayWidth(sky, PICK_RAYS)}
            strokeLinecap="round"
          />
        );
      })}
    </Svg>
  );
});

function Glow({ color, radius, id }: { color: string; radius: number; id: string }) {
  return (
    <Svg width={radius * 2} height={radius * 2}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0.16" stopColor={color} stopOpacity={0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={radius} cy={radius} r={radius} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The sun, which is also the clock. At night it is the moon. */
export const Sun = memo(function Sun({
  sky,
  night,
  lengths,
  picking,
  breath,
  dimmed,
  reduced,
}: {
  sky: Sky;
  night: Night;
  /** How long each ray is, 0 to 1. */
  lengths: readonly number[];
  /** Rays stand on the minutes of a clock. Otherwise they share the circle. */
  picking: boolean;
  breath: Breath;
  dimmed: boolean;
  reduced: boolean;
}) {
  const { radius } = sky;
  const spread = useSharedValue(picking ? 0 : 1);
  const light = useSharedValue(1);
  const breathing = useSharedValue(0);
  useEffect(() => {
    spread.value = withTiming(picking ? 0 : 1, soft(reduced ? 0 : 900));
  }, [picking, reduced, spread]);
  useEffect(() => {
    light.value = withTiming(dimmed ? 0.55 : 1, soft(400));
  }, [dimmed, light]);
  useEffect(() => {
    if (reduced || breath === 'still') breathing.value = withTiming(0, soft(reduced ? 0 : 600));
    else if (breath === 'slow')
      breathing.value = withSequence(
        withTiming(0, { duration: 1 }),
        withRepeat(withTiming(1, soft(BREATH_MS)), -1, true),
      );
    else breathing.value = withRepeat(withTiming(0.28, soft(BREATH_MS)), -1, true);
    return () => cancelAnimation(breathing);
  }, [breath, breathing, reduced]);
  const body = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathing.value * 0.075 }],
  }));
  const marks = useAnimatedStyle(() => ({ opacity: 1 - spread.value }));
  const rays = useAnimatedStyle(() => ({ opacity: light.value }));
  const disc = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(night.value, [0, 1 / 3, 2 / 3, 1], [...art.disc]),
  }));
  const glow = radius * 3.1;
  const count = picking ? PICK_RAYS : lengths.length;
  const thick = rayWidth(sky, count);
  const around = { width: glow * 2, height: glow * 2, left: -glow, top: -glow } as const;
  return (
    <Animated.View
      style={[{ position: 'absolute', left: sky.x, top: sky.y, width: 0, height: 0 }, body]}
    >
      <View style={{ position: 'absolute', ...around }}>
        <NightLayer night={night} from={0.3} to={1} leaves>
          <Glow color={art.glow.day} radius={glow} id="focus-glow-day" />
        </NightLayer>
        <NightLayer night={night} from={0.3} to={1} most={0.6}>
          <Glow color={art.glow.night} radius={glow} id="focus-glow-night" />
        </NightLayer>
      </View>
      <Animated.View style={[{ position: 'absolute' }, marks]}>
        <Marks sky={sky} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute' }, rays]}>
        {lengths.map((length, index) => (
          <Ray
            key={index}
            sky={sky}
            length={length}
            slot={slotAngle(index)}
            even={evenAngle(index, lengths.length)}
            thick={thick}
            spread={spread}
            reduced={reduced}
          />
        ))}
      </Animated.View>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: -radius,
            top: -radius,
            width: radius * 2,
            height: radius * 2,
            borderRadius: radius,
          },
          disc,
        ]}
      >
        <Svg width={radius * 2} height={radius * 2}>
          <Defs>
            <RadialGradient id="focus-shine" cx="33%" cy="30%" r="70%">
              <Stop offset="0" stopColor={art.white} stopOpacity={0.5} />
              <Stop offset="1" stopColor={art.white} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={radius} cy={radius} r={radius} fill="url(#focus-shine)" />
        </Svg>
        <NightLayer night={night} from={0.7} to={1} most={0.4} style={StyleSheet.absoluteFill}>
          <Svg width={radius * 2} height={radius * 2}>
            {/* Two quiet marks of the moon, away from the numbers. */}
            {[
              [0.05, -0.68, 0.11],
              [-0.3, 0.66, 0.09],
              [0.38, 0.62, 0.06],
            ].map(([x, y, size]) => (
              <Circle
                key={x}
                cx={radius * (1 + x!)}
                cy={radius * (1 + y!)}
                r={radius * size!}
                fill={art.moonMark}
              />
            ))}
          </Svg>
        </NightLayer>
      </Animated.View>
    </Animated.View>
  );
});
