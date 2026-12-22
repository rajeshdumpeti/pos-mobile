import { BlurView } from 'expo-blur';
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/design-system/theme';

import { withFade, withMove } from '../motion/animation';
import { daylightHaptics } from '../motion/haptics';
import { useReduceTransparency, useReducedMotion } from '../motion/hooks';
import { Icon, type DaylightIconName } from '../icons';
import { DayText } from './DayText';

export type FloatingTab = {
  key: string;
  label: string;
  accessibilityLabel?: string;
  testID?: string;
  /** A decorative icon above the label. The tab is still named by its label. */
  icon?: DaylightIconName;
};

export type FloatingTabBarProps = {
  tabs: readonly FloatingTab[];
  selectedKey: string;
  onSelect: (key: string) => void;
  /**
   * An optional control between two tabs, for example a round add button. RD-M2 decides whether
   * Quick Log lives here; the bar works either way.
   */
  center?: ReactNode;
  /** Slot position: the center control goes before the tab at this index. Default: the middle. */
  centerIndex?: number;
  /** Distance from the bottom of the parent. Default 18. */
  bottom?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type Box = { x: number; y: number; width: number; height: number };

/**
 * The glass tab bar: a 62 pt pill, 16 in from the sides. The selected tab has a muted pill that
 * slides on the snappy spring and a strong-accent label. The fill is native iOS blur under a
 * glass tint; with Reduce Transparency on, or off iOS, it is a solid `surface`. Labels keep
 * 4.5:1 on both.
 */
export function FloatingTabBar({
  tabs,
  selectedKey,
  onSelect,
  center,
  centerIndex,
  bottom,
  accessibilityLabel = 'Main tabs',
  style,
  testID,
}: FloatingTabBarProps) {
  const { daylight } = useTheme();
  const { colors, radii, sizes, spacing } = daylight;
  const reduced = useReducedMotion();
  const reduceTransparency = useReduceTransparency();
  const glass = Platform.OS === 'ios' && !reduceTransparency;
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const placed = useRef(false);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const w = useSharedValue(0);
  const h = useSharedValue(0);
  const visible = useSharedValue(0);
  const slot = centerIndex ?? Math.floor(tabs.length / 2);
  const box = boxes[selectedKey];

  useEffect(() => {
    if (!box) return;
    if (!placed.current) {
      placed.current = true;
      x.value = box.x;
      y.value = box.y;
      w.value = box.width;
      h.value = box.height;
      visible.value = withFade(1, 'quick', reduced);
      return;
    }
    x.value = withMove(box.x, 'snappy', reduced);
    y.value = withMove(box.y, 'snappy', reduced);
    w.value = withMove(box.width, 'snappy', reduced);
    h.value = withMove(box.height, 'snappy', reduced);
    if (reduced) {
      visible.value = 0;
      visible.value = withFade(1, 'quick', true);
    }
  }, [box, reduced, x, y, w, h, visible]);

  const pill = useAnimatedStyle(() => ({
    opacity: visible.value,
    width: w.value,
    height: h.value,
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  const onTabLayout = (key: string) => (event: LayoutChangeEvent) => {
    const { x: lx, y: ly, width, height } = event.nativeEvent.layout;
    setBoxes((current) => {
      const old = current[key];
      if (old && old.x === lx && old.y === ly && old.width === width && old.height === height) {
        return current;
      }
      return { ...current, [key]: { x: lx, y: ly, width, height } };
    });
  };

  const items: ReactNode[] = [];
  tabs.forEach((tab, index) => {
    if (center && index === slot) items.push(<View key="center">{center}</View>);
    const selected = tab.key === selectedKey;
    items.push(
      <Pressable
        key={tab.key}
        accessibilityRole="tab"
        accessibilityLabel={tab.accessibilityLabel ?? tab.label}
        accessibilityState={{ selected }}
        onLayout={onTabLayout(tab.key)}
        onPress={() => {
          if (selected) return;
          daylightHaptics.selection();
          onSelect(tab.key);
        }}
        testID={tab.testID}
        style={{
          minHeight: sizes.minTouchTarget,
          minWidth: sizes.minTouchTarget,
          paddingHorizontal: spacing.md,
          paddingVertical: tab.icon ? 4 : 0,
          gap: 2,
          borderRadius: radii.chip,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {tab.icon ? (
          <Icon
            name={tab.icon}
            size={22}
            strokeWidth={selected ? 2.2 : 1.9}
            color={selected ? 'accentStrong' : 'textSecondary'}
            testID={`tab-icon-${tab.key}`}
          />
        ) : null}
        <DayText
          variant="tab"
          color={selected ? 'accentStrong' : 'textSecondary'}
          maxFontSizeMultiplier={1.4}
        >
          {tab.label}
        </DayText>
      </Pressable>,
    );
  });
  if (center && slot >= tabs.length) items.push(<View key="center">{center}</View>);

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[
        {
          position: 'absolute',
          left: sizes.tabBarSideInset,
          right: sizes.tabBarSideInset,
          bottom: bottom ?? sizes.tabBarBottomInset,
          height: sizes.tabBar,
          borderRadius: radii.tabBar,
          ...daylight.layered.shadows.tabBar,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        testID={glass ? 'floating-tab-bar-glass' : 'floating-tab-bar-solid'}
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radii.tabBar,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: glass ? daylight.layered.tabBarBorder : colors.border,
            backgroundColor: glass ? daylight.layered.tabBarFill : daylight.layered.solidFill,
          },
        ]}
      >
        {glass ? (
          <BlurView
            intensity={40}
            tint={daylight.mode === 'dark' ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {glass ? (
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: daylight.layered.tabBarFill }]}
          />
        ) : null}
      </View>
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              borderRadius: radii.chip,
              backgroundColor: daylight.layered.tabCapsule,
            },
            pill,
          ]}
        />
        {items}
      </View>
    </View>
  );
}
