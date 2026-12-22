import React from 'react';
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/design-system/theme';

import { blobFadeStop, haloRadius, ringFadeEnd, ringFadeStops, ringRadii } from './glassMesh';
import type { DaylightTimeOfDay } from '../tokens';

export type GlassBackgroundProps = {
  timeOfDay: DaylightTimeOfDay;
  /** Where the avatar sits. Draws the orange halo and two thin rings behind it. */
  headerCenter?: { x: number; y: number };
  style?: StyleProp<ViewStyle>;
};

/**
 * The page behind a glass screen: the page colour and four soft colour blobs, plus an optional halo
 * and two rings behind the header avatar. It is drawn once and never moves, so it needs nothing
 * for Reduce Motion, and it is hidden from VoiceOver.
 */
export function GlassBackground({ timeOfDay, headerCenter, style }: GlassBackgroundProps) {
  const { daylight } = useTheme();
  const { layered } = daylight;
  const { width, height } = useWindowDimensions();
  const blobs = layered.mesh[timeOfDay];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="glass-background"
      style={[StyleSheet.absoluteFill, { backgroundColor: layered.pageBase }, style]}
    >
      <Svg width={width} height={height}>
        <Defs>
          {blobs.map((blob, index) => (
            <RadialGradient
              key={`blob-${index}`}
              id={`blob-${index}`}
              gradientUnits="userSpaceOnUse"
              cx={blob.x * width}
              cy={blob.y * height}
              r={blob.radius * width}
            >
              <Stop offset={0} stopColor={`#${blob.color}`} stopOpacity={blob.alpha} />
              <Stop offset={blobFadeStop} stopColor={`#${blob.color}`} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blobs.map((_, index) => (
          <Rect
            key={`fill-${index}`}
            x={0}
            y={0}
            width={width}
            height={height}
            fill={`url(#blob-${index})`}
          />
        ))}
      </Svg>
      {headerCenter ? (
        <GlassOrnament headerCenter={headerCenter} headerBottom={headerCenter.y + 30} />
      ) : null}
    </View>
  );
}

/**
 * The orange halo and two thin rings behind the header avatar. Transparent everywhere else, so it
 * sits over the shared colour field on every screen that has a header.
 */
export function GlassOrnament({
  headerCenter,
  headerBottom,
  style,
}: {
  headerCenter: { x: number; y: number };
  /** Where the header ends (pt from the top of the screen). The rings start below this. */
  headerBottom: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { daylight } = useTheme();
  const { layered } = daylight;
  const { width, height } = useWindowDimensions();
  const fade = ringFadeStops(headerBottom);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="glass-ornament"
      style={[StyleSheet.absoluteFill, style]}
    >
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient
            id="halo"
            gradientUnits="userSpaceOnUse"
            cx={headerCenter.x}
            cy={headerCenter.y}
            r={haloRadius}
          >
            <Stop
              offset={0}
              stopColor={`#${layered.halo.color}`}
              stopOpacity={layered.halo.alpha}
            />
            <Stop offset={1} stopColor={`#${layered.halo.color}`} stopOpacity={0} />
          </RadialGradient>
          {fade ? (
            <LinearGradient
              id="ringFade"
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={headerBottom}
              x2={0}
              y2={ringFadeEnd}
            >
              {fade.map((stop) => (
                <Stop
                  key={stop.offset}
                  offset={stop.offset}
                  stopColor={`#${layered.ring.color}`}
                  stopOpacity={layered.ring.alpha * stop.visibility}
                />
              ))}
            </LinearGradient>
          ) : null}
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#halo)" />
        {fade
          ? ringRadii.map((radius) => (
              <Circle
                key={radius}
                cx={headerCenter.x}
                cy={headerCenter.y}
                r={radius}
                fill="none"
                stroke="url(#ringFade)"
                strokeWidth={1.5}
              />
            ))
          : null}
      </Svg>
    </View>
  );
}
