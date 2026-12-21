import React, { forwardRef, useState } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';

export type DayPressableProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: React.ReactNode;
  /** A style, or a function of the pressed state. The function is resolved here. */
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
};

/**
 * `Pressable` that takes a pressed-state style function. This app compiles JSX through
 * NativeWind, which drops a function passed as `Pressable`'s `style` (the control then renders
 * with no fill, border or layout). So the pressed state is tracked here and a plain style is
 * handed down, the same way the current `Button` does it. Use this, never a style function on
 * `Pressable`, in Daylight components. The ref reaches the pressable, for return focus.
 */
export const DayPressable = forwardRef<View, DayPressableProps>(function DayPressable(
  { style, onPressIn, onPressOut, ...props },
  ref,
) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      {...props}
      ref={ref}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={typeof style === 'function' ? style({ pressed }) : style}
    />
  );
});
