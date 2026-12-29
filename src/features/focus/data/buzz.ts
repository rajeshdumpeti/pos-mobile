import { Platform, Vibration } from 'react-native';
import { daylightHaptics } from '@/design-system/daylight';

/**
 * Three long ones, half a second apart: to be felt on a desk, not only in the hand. An iPhone reads
 * the numbers as the times between its own fixed vibrations, Android as wait, buzz, wait, buzz.
 */
const LONG = Platform.OS === 'ios' ? [0, 900, 900] : [0, 400, 500, 400, 500, 400];
export function buzz(vibration: boolean): void {
  if (!vibration) return;
  daylightHaptics.success();
  try {
    Vibration.vibrate(LONG);
  } catch {
    /* A phone that cannot vibrate still shows it. */
  }
}
export const hush = () => {
  try {
    Vibration.cancel();
  } catch {
    /* Nothing to stop. */
  }
};
