import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { DayText, ModalGlassField, useReducedMotion } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { AuthSun } from './AuthSun';
import { useSession } from '../session';
import { arrival, useArrival, type Arrival } from '../integration/arrival';

/** Mounted once at the root. The app is already loading below, so nobody waits for this. */
export function ArrivalOverlay() {
  const shown = useArrival();
  return shown ? <Hello {...shown} /> : null;
}

function Hello({ fresh, name }: Arrival) {
  const reduced = useReducedMotion();
  const session = useSession();
  const known = session.status === 'signedIn' ? session.account.displayName : undefined;
  const first = (name ?? known)?.trim().split(/\s+/)[0];
  const words = `${fresh ? 'Welcome' : 'Welcome back'}${first ? `, ${first}` : ''}`;
  // The name may arrive a moment later; it is spoken once.
  const spoken = useRef(words);
  useEffect(() => AccessibilityInfo.announceForAccessibility?.(spoken.current), []);
  return (
    <Animated.View
      testID="arrival"
      exiting={reduced ? undefined : FadeOut.duration(320)}
      style={[StyleSheet.absoluteFill, { zIndex: 9 }]}
    >
      <ModalGlassField>
        <Pressable
          accessible={false}
          onPress={arrival.end}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 26 }}
        >
          <AuthSun from={0} to={0.5} width={190} />
          <Appear order={6}>
            <DayText variant="display" style={{ textAlign: 'center' }}>
              {words}
            </DayText>
          </Appear>
        </Pressable>
      </ModalGlassField>
    </Animated.View>
  );
}
