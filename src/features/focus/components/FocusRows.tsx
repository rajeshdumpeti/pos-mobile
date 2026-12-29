import { useRouter } from 'expo-router';
import { isFocusBuildEnabled } from '@/config/env';
import { useClock } from '@/lib/time/useClock';
import { PartRow } from '@/features/today/board/components/MyDay';
import { Row, RowCard } from '@/features/workout/components/parts';
import { useFocusView } from '../data/useFocusView';
import { useFocus } from '../FocusProvider';
import { nextChange, type Focus } from '../logic/timer';
import { focusLine } from '../logic/words';
import { focusRoutes } from '../routes';

/** A timer that needs a place outside its own screen. A finished and saved one does not. */
export const isOn = (focus: Focus | null): focus is Focus =>
  Boolean(focus && (focus.phase !== 'end' || focus.done.some((one) => !one.saved)));

/** The line changes once a minute, exactly when a minute is over. */
export const useFocusLine = (focus: Focus | null) => {
  const now = useClock(isOn(focus), nextChange(focus) ?? 0, 60_000);
  return isOn(focus) ? focusLine(focus, now) : undefined;
};

/** The running timer on Today. Nothing while no timer is on. */
export function FocusNowRow() {
  const router = useRouter();
  const line = useFocusLine(useFocus().focus);
  return line ? (
    <PartRow
      icon="target"
      title="Focus"
      line={line}
      onPress={() => router.navigate(focusRoutes.timer)}
      action={{
        label: 'Open',
        spoken: 'Open Focus',
        onPress: () => router.navigate(focusRoutes.timer),
      }}
    />
  ) : null;
}

/** Focus in Quick Log: one row that opens the timer. */
export function FocusCard() {
  return isFocusBuildEnabled() ? <Card /> : null;
}
function Card() {
  const router = useRouter();
  const line = useFocusLine(useFocus().focus);
  const { off, minutesToday } = useFocusView();
  if (off) return null;
  return (
    <RowCard>
      <Row
        icon="target"
        title="Focus"
        line={line ?? (minutesToday ? `${minutesToday} min today` : 'One thing, a quiet timer')}
        last
        onPress={() => router.navigate(focusRoutes.timer)}
      />
    </RowCard>
  );
}
