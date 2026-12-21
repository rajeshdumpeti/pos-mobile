import { PropsWithChildren } from 'react';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { daylightDuration } from '@/design-system/daylight';
import { useAuthReducedMotion } from '../presentation/useAuthMotion';

export function AuthEntrance({
  children,
  artwork = false,
}: PropsWithChildren<{ artwork?: boolean }>) {
  const reduced = useAuthReducedMotion();
  return (
    <Animated.View
      testID={artwork ? 'auth-artwork-motion' : 'auth-content-motion'}
      entering={
        reduced
          ? undefined
          : FadeIn.duration(
              artwork ? daylightDuration.gentle : daylightDuration.standard,
            ).reduceMotion(ReduceMotion.System)
      }
    >
      {children}
    </Animated.View>
  );
}
