import { useState, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';

export type TouchProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: ViewStyle;
  /** The outside of the button, for example `flex: 1` in a row. */
  outerStyle?: ViewStyle;
  radius?: number;
  /** The light that spreads from the finger. Use "light" on dark buttons. */
  glow?: 'dark' | 'light';
  pressableRef?: Ref<View>;
};

const slow = (duration: number) => ({ duration, easing: Easing.out(Easing.cubic) });

/**
 * A button that shows it was tapped: it sinks a little and a soft light spreads from the finger.
 * The light keeps going after a quick tap, so even the shortest touch is seen. With Reduce Motion
 * on, it only dims.
 */
export function Touch({
  children,
  style,
  outerStyle,
  radius = 0,
  glow = 'dark',
  pressableRef,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: TouchProps) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const sink = useSharedValue(0);
  const spread = useSharedValue(0);
  const light = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const size = Math.max(1, Math.hypot(box.width, box.height)) * 2;
  const down = (event: GestureResponderEvent) => {
    onPressIn?.(event);
    if (reduced) {
      light.value = 1;
      spread.value = 1;
      return;
    }
    x.value = event.nativeEvent?.locationX ?? box.width / 2;
    y.value = event.nativeEvent?.locationY ?? box.height / 2;
    sink.value = withTiming(1, slow(140));
    spread.value = 0.1;
    spread.value = withTiming(1, slow(560));
    light.value = 1;
  };
  const up = (event: GestureResponderEvent) => {
    onPressOut?.(event);
    sink.value = reduced ? 0 : withTiming(0, slow(320));
    light.value = withTiming(0, slow(reduced ? 150 : 620));
  };
  const body = useAnimatedStyle(() => ({ transform: [{ scale: 1 - sink.value * 0.025 }] }));
  const shine = useAnimatedStyle(() => ({
    opacity: light.value,
    transform: [
      { translateX: x.value - size / 2 },
      { translateY: y.value - size / 2 },
      { scale: spread.value },
    ],
  }));
  const color = glow === 'light' ? 'rgba(255,255,255,0.22)' : daylight.layered.divider;
  return (
    <Pressable
      {...props}
      ref={pressableRef}
      disabled={disabled}
      accessibilityState={{ ...props.accessibilityState, disabled: Boolean(disabled) }}
      onPressIn={down}
      onPressOut={up}
      onLayout={({ nativeEvent: { layout } }) =>
        setBox({ width: layout.width, height: layout.height })
      }
      style={outerStyle}
    >
      <Animated.View style={[{ borderRadius: radius }, style, body]}>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
        >
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: color,
              },
              shine,
            ]}
          />
        </View>
        {children}
      </Animated.View>
    </Pressable>
  );
}
