import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  DayText,
  ModalGlassField,
  RoundButton,
  floatingChromeLayout,
  useReducedMotion,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Box } from './Board';

const calm = Easing.bezier(0.3, 0.8, 0.2, 1);
const OPEN_MS = 420;
const CLOSE_MS = 320;

/**
 * A card that grows from its place on the board into a page, and goes back into its place. The
 * page itself keeps its size, and only the window around it grows, so nothing inside is stretched.
 */
export function OpenedCard({
  title,
  from,
  onClosed,
  message,
  children,
}: {
  title: string;
  /** Where the card was, inside the area this covers. */
  from: Box;
  onClosed: () => void;
  /** The short message at the bottom. Inside, so a screen reader can reach its Undo. */
  message?: ReactNode;
  children: ReactNode;
}) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const width = windowWidth;
  const height = windowHeight - insets.top;
  const open = useSharedValue(0);
  const leaving = useRef(false);
  useEffect(() => {
    open.value = withTiming(1, { duration: reduced ? 150 : OPEN_MS, easing: calm });
  }, [open, reduced]);
  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    open.value = withTiming(0, { duration: reduced ? 150 : CLOSE_MS, easing: calm }, () =>
      runOnJS(onClosed)(),
    );
  }, [onClosed, open, reduced]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [close]);

  const { x, y } = from;
  const around = useAnimatedStyle(() => {
    if (reduced) return { left: 0, top: 0, width, height, borderRadius: 0, opacity: open.value };
    const rest = 1 - open.value;
    return {
      left: x * rest,
      top: y * rest,
      width: from.width + (width - from.width) * open.value,
      height: from.height + (height - from.height) * open.value,
      borderRadius: 26 * rest,
      opacity: 1,
    };
  }, [from.height, from.width, height, reduced, width, x, y]);
  const inside = useAnimatedStyle(() => {
    const rest = reduced ? 0 : 1 - open.value;
    return { transform: [{ translateX: -x * rest }, { translateY: -y * rest }] };
  }, [reduced, x, y]);
  return (
    <Animated.View
      testID="review-card"
      accessibilityViewIsModal
      onAccessibilityEscape={close}
      style={[{ position: 'absolute', overflow: 'hidden' }, around]}
    >
      <Animated.View style={[{ width, height }, inside]}>
        <View style={StyleSheet.absoluteFill}>
          <ModalGlassField>{null}</ModalGlassField>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            gap: 14,
            paddingTop: daylight.spacing.sm,
            paddingHorizontal: daylight.spacing.screen,
            paddingBottom: floatingChromeLayout(insets.bottom).contentBottom,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
            <RoundButton icon="back" accessibilityLabel={`Back from ${title}`} onPress={close} />
            <DayText
              variant="title"
              accessibilityRole="header"
              style={{ fontSize: 23, lineHeight: 28, flex: 1 }}
            >
              {title}
            </DayText>
          </View>
          {children}
        </ScrollView>
        {message}
      </Animated.View>
    </Animated.View>
  );
}
