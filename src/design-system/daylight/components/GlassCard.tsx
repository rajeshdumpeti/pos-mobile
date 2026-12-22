import { BlurView } from 'expo-blur';
import React, { type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { useReduceTransparency } from '../motion/hooks';

export type GlassCardVariant = 'card' | 'raised' | 'success';

export type GlassCardProps = {
  children?: ReactNode;
  variant?: GlassCardVariant;
  /** Corner radius. Defaults to the Layered Glass card radius (26); raised rows use 21. */
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** A frosted surface over the page colour field. With Reduce Transparency, or off iOS, the blur becomes a solid fill. */
export function useGlassBlur() {
  const reduceTransparency = useReduceTransparency();
  return Platform.OS === 'ios' && !reduceTransparency;
}

/**
 * The glass card: a blur, a translucent fill, a one point border and a one point highlight along
 * the top edge. Children go inside. Only layout (padding, gap) belongs in `style`.
 */
export function GlassCard({
  children,
  variant = 'card',
  radius = 26,
  style,
  testID,
}: GlassCardProps) {
  const { daylight } = useTheme();
  const { layered } = daylight;
  const blur = useGlassBlur();
  const fill =
    variant === 'raised'
      ? layered.raisedFill
      : variant === 'success'
        ? layered.successFill
        : layered.cardFill;
  const border =
    variant === 'raised'
      ? layered.raisedBorder
      : variant === 'success'
        ? layered.successBorder
        : layered.cardBorder;
  const shadow = variant === 'raised' ? layered.shadows.raised : layered.shadows.card;
  return (
    <View
      testID={testID}
      style={[
        // The fill sits on this view (not a child) so iOS has something to cast the shadow from.
        { borderRadius: radius, backgroundColor: blur ? fill : layered.solidFill },
        blur ? shadow : null,
      ]}
    >
      <View
        pointerEvents="none"
        testID={blur ? 'glass-card-blur' : 'glass-card-solid'}
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: border,
          },
        ]}
      >
        {blur ? (
          <>
            <BlurView
              intensity={layered.blurIntensity}
              tint={layered.blurTint}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: radius / 2,
                right: radius / 2,
                height: 1,
                backgroundColor: layered.cardHighlight,
              }}
            />
          </>
        ) : null}
      </View>
      <View style={[{ borderRadius: radius }, style]}>{children}</View>
    </View>
  );
}
