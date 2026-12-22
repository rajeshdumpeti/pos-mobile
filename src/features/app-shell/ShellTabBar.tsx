import type { DaylightIconName } from '@/design-system/daylight';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayPressable, FloatingTabBar, Icon, floatingChromeLayout } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes } from '@/navigation';
import { useShellDestination } from './useShellDestination';

/**
 * The glass tab bar: Today, Plan, Focus, Review, with the round "Open Quick Log" button in the
 * centre slot between Plan and Focus (the only way into Quick Log, as before).
 */
const tabIcons: Record<string, DaylightIconName> = {
  index: 'sun',
  plan: 'cal',
  focus: 'target',
  review: 'checkCircle',
};

export function ShellTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets(),
    chrome = floatingChromeLayout(insets.bottom),
    open = useShellDestination(),
    { colors, layered } = useTheme().daylight;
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
            // The raised orb: 58 pt, lifted 14 pt, with a 5 pt ring in the bar's colour.
            width: 58 + 10,
            height: 58 + 10,
            borderRadius: (58 + 10) / 2,
            borderWidth: 5,
            borderColor: layered.orbRing,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accent,
            transform: [{ translateY: -14 }],
            opacity: pressed ? 0.86 : 1,
          })}
        >
          <Icon name="grid" size={24} color="onAccent" />
        </DayPressable>
      }
    />
  );
}
