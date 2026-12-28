import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayPressable, FloatingTabBar, Icon, floatingChromeLayout } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes } from '@/navigation';
import { useShellDestination } from './useShellDestination';

const tabs = [
  { key: 'index', label: 'Today', icon: 'sunrise' },
  { key: 'plan', label: 'Plan', icon: 'cal' },
  { key: 'life', label: 'Life', icon: 'grid' },
  { key: 'review', label: 'Review', icon: 'bars' },
] as const;

/** The same bar as the tabs, with Life lit, for a module's own screens inside Life. */
export function LifeTabBar() {
  const insets = useSafeAreaInsets();
  const open = useShellDestination();
  const { colors } = useTheme().daylight;
  return (
    <FloatingTabBar
      tabs={tabs}
      selectedKey="life"
      bottom={floatingChromeLayout(insets.bottom).tabBarBottom}
      onSelect={(key) => open(routes.app[key as (typeof tabs)[number]['key']])}
      center={
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel="Open Quick Log"
          onPress={() => open(routes.app.quickLog)}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.ink,
            opacity: pressed ? 0.86 : 1,
          })}
        >
          <Icon name="plus" size={24} color="onInk" />
        </DayPressable>
      }
    />
  );
}
