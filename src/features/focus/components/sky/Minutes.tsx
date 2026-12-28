import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { sky as art } from '../../art';
import { Twinkle } from './Backdrop';
import { spotOf, starPath, type Sky } from './geometry';

const GROUPS = 3;
export const FLY_MS = 1_500;

/** One minute is over: its ray leaves the sun and becomes a star. */
function Flying({
  sky,
  star,
  angle,
  onLanded,
}: {
  sky: Sky;
  star: number;
  /** Where the ray was, in degrees. */
  angle: number;
  onLanded: (star: number) => void;
}) {
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withTiming(
      1,
      { duration: FLY_MS, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(onLanded)(star);
      },
    );
    // One ray, one flight.
  }, []);
  const turn = (angle / 180) * Math.PI;
  const far = sky.inner + sky.ray;
  const from = { x: sky.x + Math.sin(turn) * far, y: sky.y - Math.cos(turn) * far };
  const spot = spotOf(star);
  const to = { x: spot.x * sky.width, y: spot.y * sky.height };
  // A soft bow. Nothing in the sky flies in a straight line.
  const over = {
    x: (from.x + to.x) / 2 + Math.cos(turn) * 46,
    y: (from.y + to.y) / 2 - 34,
  };
  const style = useAnimatedStyle(() => {
    const t = way.value;
    const rest = 1 - t;
    return {
      transform: [
        { translateX: rest * rest * from.x + 2 * rest * t * over.x + t * t * to.x - 12 },
        { translateY: rest * rest * from.y + 2 * rest * t * over.y + t * t * to.y - 12 },
        { scale: 1 - t * 0.4 },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Svg width={24} height={24}>
        <Path d={starPath(12, 12, 4)} fill={art.star} />
      </Svg>
    </Animated.View>
  );
}

/**
 * Every star is one minute. `gather` brings them home: at the end they all go back into the sun.
 */
export const Minutes = memo(function Minutes({
  sky,
  night,
  count,
  angle,
  gather,
  reduced,
}: {
  sky: Sky;
  night: SharedValue<number>;
  count: number;
  /** The place of the ray that has just ended. */
  angle: number;
  gather: boolean;
  reduced: boolean;
}) {
  const [flying, setFlying] = useState<readonly { star: number; angle: number }[]>([]);
  const before = useRef(count);
  useEffect(() => {
    // Only a minute that passes on screen flies. After a time away they are simply there.
    if (!reduced && count === before.current + 1) {
      const star = count - 1;
      setFlying((all) => [...all, { star, angle }]);
    } else if (count < before.current) setFlying([]);
    before.current = count;
  }, [angle, count, reduced]);
  const land = (star: number) => setFlying((all) => all.filter((one) => one.star !== star));
  const home = useSharedValue(0);
  useEffect(() => {
    home.value = gather
      ? withDelay(
          reduced ? 0 : 300,
          withTiming(1, { duration: reduced ? 0 : 1_600, easing: Easing.in(Easing.cubic) }),
        )
      : 0;
  }, [gather, home, reduced]);
  const layer = useAnimatedStyle(() => {
    const size = 1 - home.value;
    return {
      opacity: (0.35 + 0.65 * night.value) * (1 - home.value * 0.6),
      transform: [
        { translateX: (sky.x - sky.width / 2) * home.value },
        { translateY: (sky.y - sky.height / 2) * home.value },
        { scale: Math.max(0.001, size) },
      ],
    };
  });
  const inTheAir = new Set(flying.map((one) => one.star));
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, layer]} testID="focus-stars">
        {Array.from({ length: GROUPS }, (_, group) => (
          <Twinkle key={group} seconds={2.2 + group * 0.7} still={reduced}>
            <Svg width={sky.width} height={sky.height}>
              {Array.from({ length: count }, (_star, star) => star)
                .filter((star) => star % GROUPS === group && !inTheAir.has(star))
                .map((star) => {
                  const spot = spotOf(star);
                  return (
                    <Path
                      key={star}
                      d={starPath(spot.x * sky.width, spot.y * sky.height, spot.size)}
                      fill={art.star}
                    />
                  );
                })}
            </Svg>
          </Twinkle>
        ))}
      </Animated.View>
      {flying.map((one) => (
        <Flying key={one.star} sky={sky} star={one.star} angle={one.angle} onLanded={land} />
      ))}
    </>
  );
});

/** A ring of light and a shooting star, each time `moment` goes up. */
export const Celebration = memo(function Celebration({
  sky,
  moment,
  big,
}: {
  sky: Sky;
  moment: number;
  /** Also the shooting star. */
  big: boolean;
}) {
  const ring = useSharedValue(0);
  const shoot = useSharedValue(0);
  useEffect(() => {
    if (!moment) return;
    ring.value = 0;
    ring.value = withTiming(1, { duration: 1_100, easing: Easing.out(Easing.quad) });
    if (!big) return;
    shoot.value = 0;
    shoot.value = withTiming(1, { duration: 1_350, easing: Easing.linear });
  }, [big, moment, ring, shoot]);
  const size = sky.radius * 2;
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value > 0 ? (1 - ring.value) * 0.7 : 0,
    transform: [{ scale: 1 + ring.value * 2.6 }],
  }));
  const shootStyle = useAnimatedStyle(() => ({
    opacity: shoot.value > 0 && shoot.value < 1 ? Math.sin(Math.PI * shoot.value) : 0,
    transform: [
      { translateX: sky.width * (0.12 + 0.8 * shoot.value) - 92 },
      { translateY: sky.height * (0.11 + 0.16 * shoot.value) },
      { rotate: '14deg' },
    ],
  }));
  return (
    <>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: sky.x - sky.radius,
            top: sky.y - sky.radius,
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderColor: art.star,
          },
          ringStyle,
        ]}
      />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, shootStyle]}>
        <Svg width={92} height={3}>
          <Defs>
            <LinearGradient id="focus-tail" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={art.white} stopOpacity={0} />
              <Stop offset="1" stopColor={art.white} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={92} height={2.6} rx={1.3} fill="url(#focus-tail)" />
        </Svg>
      </Animated.View>
    </>
  );
});
