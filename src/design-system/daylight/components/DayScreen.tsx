import React, { type ReactNode } from 'react';
import {
  ScrollView,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/design-system/theme';

import { useFloatingChrome } from './floatingChrome';

export type DayScreenProps = {
  children: ReactNode;
  testID?: string;
  refreshControl?: ScrollViewProps['refreshControl'];
  /**
   * Leave room under the content for the glass tab bar, and for the floating mic and Add when
   * `floatingActions` is true.
   */
  tabBar?: boolean;
  floatingActions?: boolean;
  /** Drawn over the scroll view, for example `FloatingActions` and a `Toast`. */
  overlay?: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

/**
 * The Daylight screen: ground color, safe area at the top, a scrolling column with 22 pt side
 * padding, and room under it for the floating chrome.
 */
export function DayScreen({
  children,
  testID,
  refreshControl,
  tabBar = true,
  floatingActions = false,
  overlay,
  contentContainerStyle,
}: DayScreenProps) {
  const { daylight } = useTheme();
  const chrome = useFloatingChrome();
  const bottom = !tabBar
    ? daylight.spacing.xxl
    : floatingActions
      ? chrome.contentBottomWithActions
      : chrome.contentBottom;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: daylight.colors.background }}>
      <View style={{ flex: 1 }}>
        <ScrollView
          testID={testID}
          refreshControl={refreshControl}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={false}
          style={{ flex: 1, minHeight: 0 }}
          contentContainerStyle={[
            {
              flexGrow: 1,
              gap: 14,
              paddingTop: daylight.spacing.sm,
              paddingHorizontal: daylight.spacing.screen,
              paddingBottom: bottom,
            },
            contentContainerStyle,
          ]}
        >
          {children}
        </ScrollView>
        {overlay}
      </View>
    </SafeAreaView>
  );
}
