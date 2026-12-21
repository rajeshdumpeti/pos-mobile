import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { daylightSizes } from '../tokens';

/**
 * Where the glass tab bar and the floating mic and Add sit, and how much room a scrolling screen
 * must leave under its content so nothing hides behind them. Pure, so it can be tested.
 */
export function floatingChromeLayout(bottomInset: number) {
  // On a phone with a home indicator the bar floats a little above it; otherwise 18 pt up.
  const tabBarBottom = Math.max(bottomInset - 8, daylightSizes.tabBarBottomInset);
  const actionsBottom = tabBarBottom + daylightSizes.tabBar + 14;
  return {
    tabBarBottom,
    actionsBottom,
    /** Bottom padding for a scroll view under the bar. */
    contentBottom: tabBarBottom + daylightSizes.tabBar + 20,
    /** Bottom padding when the floating mic and Add are shown too. */
    contentBottomWithActions: actionsBottom + daylightSizes.round + 20,
  };
}

export function useFloatingChrome() {
  return floatingChromeLayout(useSafeAreaInsets().bottom);
}
