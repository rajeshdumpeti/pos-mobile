import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { LifeTile } from '@/features/app-shell/LifeTiles';
import { isFocusBuildEnabled } from '@/config/env';
import { useTheme } from '@/design-system/theme';
import { useFocusView } from '../data/useFocusView';
import { useFocus } from '../FocusProvider';
import { focusRoutes } from '../routes';
import { useFocusLine } from './FocusRows';

/** Focus inside Life. */
export function LifeFocusTile() {
  return isFocusBuildEnabled() ? <Square /> : null;
}

function Square() {
  const router = useRouter();
  const line = useFocusLine(useFocus().focus);
  const { off, view, minutesToday } = useFocusView();
  if (off) return null;
  const days = view?.days.slice(-DAYS).map((day) => day.focused_seconds) ?? [];
  return (
    <LifeTile
      icon="target"
      title="Focus"
      line={line ?? (minutesToday ? `${minutesToday} min today` : 'One thing, a quiet timer')}
      picture={days.some(Boolean) ? <Bars days={days} /> : undefined}
      onPress={() => router.navigate(focusRoutes.timer)}
    />
  );
}

const DAYS = 5;
const HEIGHT = 34;
/** The last five days beside each other. Today is the orange one. A day without focus is a dot. */
function Bars({ days }: { days: readonly number[] }) {
  const { colors } = useTheme().daylight;
  const most = Math.max(...days);
  return (
    <View style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
      {days.map((seconds, index) => (
        <View
          key={index}
          style={{
            width: 7,
            height: Math.max(7, (seconds / most) * HEIGHT),
            borderRadius: 4,
            backgroundColor: index === days.length - 1 ? colors.accent : colors.track,
          }}
        />
      ))}
    </View>
  );
}
