import React, { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/design-system/theme';

import { useFloatingChrome } from './floatingChrome';
import { GlassOrnament } from './GlassBackground';
import { HeaderBottomContext } from './headerBottom';
import { HeaderFade } from './HeaderFade';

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
  /** Told when the direction of scrolling changes: true while reading on, false at the top or back up. */
  onScrollAway?: (away: boolean) => void;
};

/** Smaller moves of a finger are not a direction. */
const DIRECTION = 8;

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
  onScrollAway,
}: DayScreenProps) {
  const [scrolled, setScrolled] = useState(false);
  const place = useRef({ y: 0, away: false });
  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const y = contentOffset.y;
    setScrolled(y > 4);
    // The bounce at the end is not a way back up.
    const end = contentSize.height - layoutMeasurement.height;
    if (y > end - 2 && end > 0 && place.current.away) return;
    if (y > DIRECTION && Math.abs(y - place.current.y) < DIRECTION) return;
    const away = y > DIRECTION && y > place.current.y;
    place.current.y = y;
    if (away === place.current.away) return;
    place.current.away = away;
    onScrollAway?.(away);
  };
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
            onScroll={onScroll}
            scrollEventThrottle={16}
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
      <HeaderFade top={insets.top} shown={scrolled} />
    </View>
  );
}
