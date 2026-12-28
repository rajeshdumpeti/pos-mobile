import { useRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { daylightHaptics } from '@/design-system/daylight';
import { LEAST_MINUTES, MOST_MINUTES, minutesLabel } from '../logic/timer';
import { dialRadius, type Sky } from './sky/geometry';

const STEP = 5;
export const inRange = (minutes: number) =>
  Math.min(MOST_MINUTES, Math.max(LEAST_MINUTES, minutes));

/** The minutes a finger points at. Going past the top never jumps from 60 to 5. */
export function minutesAt(x: number, y: number, middle: number, before: number): number {
  const turn = Math.atan2(x - middle, middle - y) / (2 * Math.PI);
  const minutes = Math.round((turn < 0 ? turn + 1 : turn) * 12) * STEP || MOST_MINUTES;
  if (Math.abs(minutes - before) > 30) return before > 30 ? MOST_MINUTES : LEAST_MINUTES;
  return inRange(minutes);
}

/** Turning the sun chooses the minutes: one ray is one minute. */
export function Dial({
  sky,
  minutes,
  onChange,
}: {
  sky: Sky;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const radius = dialRadius(sky);
  const latest = useRef(minutes);
  latest.current = minutes;
  const set = (next: number) => {
    if (next === latest.current) return;
    latest.current = next;
    daylightHaptics.selection();
    onChange(next);
  };
  const turn = ({ nativeEvent }: GestureResponderEvent) => {
    const { locationX, locationY } = nativeEvent;
    // Near the middle the direction means nothing.
    if (Math.hypot(locationX - radius, locationY - radius) < sky.radius * 0.35) return;
    set(minutesAt(locationX, locationY, radius, latest.current));
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Minutes"
      accessibilityValue={{
        min: LEAST_MINUTES,
        max: MOST_MINUTES,
        now: minutes,
        text: minutesLabel(minutes),
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        set(inRange(minutes + (nativeEvent.actionName === 'increment' ? STEP : -STEP)))
      }
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={turn}
      onResponderMove={turn}
      testID="focus-dial"
      style={{
        position: 'absolute',
        left: sky.x - radius,
        top: sky.y - radius,
        width: radius * 2,
        height: radius * 2,
        borderRadius: radius,
      }}
    />
  );
}
