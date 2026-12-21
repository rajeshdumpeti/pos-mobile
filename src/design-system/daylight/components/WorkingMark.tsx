import React, { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '../motion/hooks';
import { SunArcMark } from './SunArcMark';

/** The sun mark pulsing gently while something is worked out on the device. Still under Reduce Motion. */
export function WorkingMark({ testID = 'working-mark' }: { testID?: string }) {
  const reduced = useReducedMotion();
  const level = useSharedValue(1);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(level);
      level.value = 1;
      return;
    }
    level.value = withRepeat(
      withSequence(withTiming(0.55, { duration: 700 }), withTiming(1, { duration: 700 })),
      -1,
    );
    return () => cancelAnimation(level);
  }, [reduced, level]);
  const style = useAnimatedStyle(() => ({ opacity: level.value }));
  return (
    <Animated.View style={style} testID={testID}>
      <SunArcMark width={96} sunAt={0.5} />
    </Animated.View>
  );
}
