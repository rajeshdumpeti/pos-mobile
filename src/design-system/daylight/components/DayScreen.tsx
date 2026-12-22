import React, { useCallback, useState, type ReactNode } from 'react';
import {
  ScrollView,
  View,
  useWindowDimensions,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/design-system/theme';

import { useFloatingChrome } from './floatingChrome';
import { GlassOrnament } from './GlassBackground';
import { HeaderBottomContext } from './headerBottom';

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
  /** Draws the orange halo and rings behind the header avatar. For screens with a ShellHeader. */
  headerOrnament?: boolean;
};

/**
 * The Daylight screen: transparent, so the shared colour field shows through; safe area at the top, a scrolling column with 22 pt side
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
  headerOrnament = false,
}: DayScreenProps) {
  const { daylight } = useTheme();
  const chrome = useFloatingChrome();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The avatar: 22 in from the right edge, 44 pt across, just under the status bar.
  const headerCenter = headerOrnament
    ? { x: width - daylight.spacing.screen - 22, y: insets.top + daylight.spacing.sm + 22 }
    : undefined;
  // Where the header ends on screen. Until it has been measured, assume one row of avatar height.
  const [measured, setMeasured] = useState<number>();
  const reportHeaderBottom = useCallback(
    (contentY: number) => setMeasured(insets.top + contentY + 8),
    [insets.top],
  );
  const headerBottom = measured ?? (headerCenter ? headerCenter.y + 22 : 0);
  const bottom = !tabBar
    ? daylight.spacing.xxl
    : floatingActions
      ? chrome.contentBottomWithActions
      : chrome.contentBottom;
  return (
    <View style={{ flex: 1 }}>
      {headerCenter ? (
        <GlassOrnament headerCenter={headerCenter} headerBottom={headerBottom} />
      ) : null}
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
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
            <HeaderBottomContext.Provider value={reportHeaderBottom}>
              {children}
            </HeaderBottomContext.Provider>
          </ScrollView>
          {overlay}
        </View>
      </SafeAreaView>
    </View>
  );
}
