import { memo, useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { sky as art } from '../../art';
import { clouds, farStars, hillPath, hillY, type Cloud, type Sky } from './geometry';

type Night = SharedValue<number>;
/** 0 before `from`, 1 after `to`. */
export const share = (value: number, from: number, to: number) => {
  'worklet';
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
};
const fill = StyleSheet.absoluteFill;

/** A layer that comes with the night, or goes with it. Only its opacity ever changes. */
export function NightLayer({
  night,
  from,
  to,
  most = 1,
  leaves = false,
  style,
  children,
}: {
  night: Night;
  from: number;
  to: number;
  most?: number;
  leaves?: boolean;
  style?: ViewStyle;
  children: ReactNode;
}) {
  const animated = useAnimatedStyle(() => {
    const here = share(night.value, from, to);
    return { opacity: (leaves ? 1 - here : here) * most };
  });
  return <Animated.View style={[fill, style, animated]}>{children}</Animated.View>;
}

/** Comes and goes a little, forever. Still with Reduce Motion. */
export function Twinkle({
  seconds,
  still,
  children,
}: {
  seconds: number;
  still: boolean;
  children: ReactNode;
}) {
  const light = useSharedValue(1);
  useEffect(() => {
    light.value = still
      ? 1
      : withRepeat(
          withTiming(0.5, { duration: seconds * 1000, easing: Easing.inOut(Easing.sin) }),
          -1,
          true,
        );
    return () => cancelAnimation(light);
  }, [light, seconds, still]);
  const style = useAnimatedStyle(() => ({ opacity: light.value }));
  return <Animated.View style={[fill, style]}>{children}</Animated.View>;
}

function Gradient({ stage }: { stage: number }) {
  const id = `focus-sky-${stage}`;
  const [top, middle, low] = art.stages[stage]!.colors;
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.385" stopColor={middle} />
          <Stop offset="0.74" stopColor={low} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

const puffs = [
  [0, 0, 1],
  [1.1, 0.15, 0.8],
  [-1.1, 0.2, 0.75],
  [0.4, -0.45, 0.85],
  [2, 0.35, 0.5],
  [-1.9, 0.38, 0.45],
] as const;
function CloudView({ cloud, sky, still }: { cloud: Cloud; sky: Sky; still: boolean }) {
  const size = cloud.size * 24;
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = 0;
    if (!still)
      way.value = withRepeat(
        withTiming(1.5, { duration: cloud.seconds * 1000, easing: Easing.linear }),
        -1,
        false,
      );
    return () => cancelAnimation(way);
  }, [cloud.seconds, still, way]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (((cloud.x + way.value) % 1.5) - 0.25) * sky.width - size * 2.6 }],
  }));
  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, top: cloud.y * sky.height - size * 1.4 }, style]}
    >
      {/* One shape, so the parts do not show through each other. */}
      <Svg width={size * 5.2} height={size * 2.6} opacity={0.32}>
        {puffs.map(([x, y, radius], index) => (
          <Circle
            key={index}
            cx={(x + 2.6) * size}
            cy={(y + 1.4) * size}
            r={radius * size}
            fill={art.white}
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Day, golden hour, dusk and night lie on top of each other. The clouds leave with the light. */
export const Backdrop = memo(function Backdrop({
  sky,
  night,
  still,
}: {
  sky: Sky;
  night: Night;
  still: boolean;
}) {
  return (
    <View style={fill}>
      <Gradient stage={0} />
      {[1, 2, 3].map((stage) => (
        <NightLayer
          key={stage}
          night={night}
          from={art.stages[stage - 1]!.from}
          to={art.stages[stage]!.from}
        >
          <Gradient stage={stage} />
        </NightLayer>
      ))}
      <NightLayer night={night} from={0.5} to={1} most={0.5}>
        {[0, 1].map((group) => (
          <Twinkle key={group} seconds={2.4 + group} still={still}>
            <Svg width={sky.width} height={sky.height}>
              {farStars
                .filter((_, index) => index % 2 === group)
                .map((star, index) => (
                  <Circle
                    key={index}
                    cx={star.x * sky.width}
                    cy={star.y * sky.height}
                    r={star.size}
                    fill={art.white}
                  />
                ))}
            </Svg>
          </Twinkle>
        ))}
      </NightLayer>
      <NightLayer night={night} from={0} to={0.74} leaves>
        {clouds.map((cloud, index) => (
          <CloudView key={index} cloud={cloud} sky={sky} still={still} />
        ))}
      </NightLayer>
    </View>
  );
});

function Land({ sky, time }: { sky: Sky; time: 'day' | 'night' }) {
  const colors = art.hills[time];
  const x = sky.width * 0.8;
  const y = hillY(sky, 1, x) + 3;
  const trees = [
    [0.13, 1],
    [0.18, 0.75],
    [0.9, 0.8],
  ] as const;
  return (
    <Svg width={sky.width} height={sky.height}>
      <Path d={hillPath(sky, 0)} fill={colors[0]} />
      <Path d={hillPath(sky, 1)} fill={colors[1]} />
      <Path
        d={`M${x - 12} ${y + 3}V${y - 16}H${x - 17}L${x} ${y - 30}L${x + 6} ${y - 25}V${y - 31}H${x + 11}V${y - 21}L${x + 17} ${y - 16}H${x + 12}V${y + 3}Z`}
        fill={colors[2]}
      />
      <Rect x={x - 6} y={y - 12} width={9} height={9} fill={art.white} opacity={0.12} />
      {trees.map(([at, size]) => {
        const tree = at * sky.width;
        const foot = hillY(sky, 1, tree) + 4;
        const tall = size * 30;
        return (
          <Path
            key={at}
            d={`M${tree - tall * 0.3} ${foot}L${tree} ${foot - tall}L${tree + tall * 0.3} ${foot}Z`}
            fill={colors[2]}
          />
        );
      })}
      <Path d={hillPath(sky, 2)} fill={colors[2]} />
    </Svg>
  );
}

/** Hills and a small house. In the evening someone puts the light on. */
export const Hills = memo(function Hills({ sky, night }: { sky: Sky; night: Night }) {
  const x = sky.width * 0.8;
  const y = hillY(sky, 1, x) + 3;
  return (
    <View style={fill}>
      <Land sky={sky} time="day" />
      <NightLayer night={night} from={0} to={1}>
        <Land sky={sky} time="night" />
      </NightLayer>
      <NightLayer night={night} from={0.45} to={0.78}>
        <Svg width={sky.width} height={sky.height}>
          <Defs>
            <RadialGradient id="focus-lamp" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={art.lamp} stopOpacity={0.45} />
              <Stop offset="1" stopColor={art.lamp} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={x - 1} cy={y - 8} r={30} fill="url(#focus-lamp)" />
          <Rect x={x - 6} y={y - 12} width={9} height={9} fill={art.lamp} />
        </Svg>
      </NightLayer>
    </View>
  );
});
