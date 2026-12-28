import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '@/design-system/daylight';
import { sky as art } from '../../art';
import { Backdrop, Hills } from './Backdrop';
import type { Sky } from './geometry';
import { Celebration, Minutes } from './Minutes';
import { Sun, type Breath } from './Sun';

/**
 * The whole picture behind Focus. It only shows what the timer says and is decorative: every fact
 * in it is also said in words. With Reduce Motion only the colours change.
 */
export function FocusSky({
  sky,
  night: target,
  lengths,
  picking = false,
  breath = 'still',
  dimmed = false,
  minutes,
  angle = 0,
  gather = false,
  celebrate = 0,
  big = false,
}: {
  sky: Sky;
  /** 0 is day, 1 is night. */
  night: number;
  lengths: readonly number[];
  picking?: boolean;
  breath?: Breath;
  dimmed?: boolean;
  /** One star each. */
  minutes: number;
  angle?: number;
  gather?: boolean;
  celebrate?: number;
  big?: boolean;
}) {
  const reduced = useReducedMotion();
  const night = useSharedValue(target);
  useEffect(() => {
    // Small steps every second read as one slow change. A big step takes its time.
    const far = Math.abs(target - night.value) > 0.08;
    night.value = withTiming(target, {
      duration: far ? (reduced ? 300 : 2_000) : 1_000,
      easing: far ? Easing.inOut(Easing.cubic) : Easing.linear,
    });
  }, [night, reduced, target]);
  // Only a ray that really changed draws again.
  const key = lengths.join();
  const steady = useMemo(() => lengths, [key]);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="focus-sky"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: art.stages[0].colors[1], overflow: 'hidden' },
      ]}
    >
      <Backdrop sky={sky} night={night} still={reduced} />
      <Minutes
        sky={sky}
        night={night}
        count={minutes}
        angle={angle}
        gather={gather}
        reduced={reduced}
      />
      {reduced ? null : <Celebration sky={sky} moment={celebrate} big={big} />}
      <Sun
        sky={sky}
        night={night}
        lengths={steady}
        picking={picking}
        breath={breath}
        dimmed={dimmed}
        reduced={reduced}
      />
      <Hills sky={sky} night={night} />
    </View>
  );
}
