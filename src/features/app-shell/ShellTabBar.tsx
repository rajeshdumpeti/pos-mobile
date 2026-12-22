import type { DaylightIconName } from '@/design-system/daylight';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayPressable, FloatingTabBar, Icon, floatingChromeLayout } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes } from '@/navigation';
import { useShellDestination } from './useShellDestination';

/**
 * The glass tab bar: Today, Plan, Life, Review, with the round "Open Quick Log" button in the
 * centre slot between Plan and Life (the only way into Quick Log, as before).
 */
const tabIcons: Record<string, DaylightIconName> = {
  index: 'sunrise',
  plan: 'cal',
  life: 'grid',
  review: 'bars',
};

export function ShellTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets(),
    chrome = floatingChromeLayout(insets.bottom),
    open = useShellDestination(),
    { colors } = useTheme().daylight;
  const tabs = state.routes.map((route) => ({
    key: route.key,
    label: descriptors[route.key]?.options.title ?? route.name,
    icon: tabIcons[route.name],
  }));
  return (
    <FloatingTabBar
      tabs={tabs}
      selectedKey={state.routes[state.index]?.key ?? ''}
      bottom={chrome.tabBarBottom}
      onSelect={(key) => {
        const route = state.routes.find((candidate) => candidate.key === key);
        if (!route) return;
        const event = navigation.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (!event.defaultPrevented) navigation.navigate(route.name);
      }}
      center={
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel="Open Quick Log"
          onPress={() => open(routes.app.quickLog)}
          style={({ pressed }) => ({
            // Inside the bar, not raised: a 52 pt ink circle with a white plus.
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
