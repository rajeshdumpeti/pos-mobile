import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/design-system/theme';

import { daylightHaptics } from '../motion/haptics';
import { useReducedMotion } from '../motion/hooks';
import { DayText } from './DayText';

/** Milliseconds, from the Pro launch board. The whole thing is over by `end`. */
export const launchTimeline = {
  drawStart: 280,
  drawEnd: 640,
  wordmark: 820,
  handOff: 1040,
  end: 1250,
  reducedCrossfade: 150,
} as const;

export type LaunchOverlayProps = {
  /** Fonts are ready and the native splash is gone: the clock starts. Until then, the first frame. */
  ready: boolean;
  /** Called once, when the overlay has finished, been tapped or been crossfaded away. */
  onDone: () => void;
  testID?: string;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
// Same geometry as the native splash mark (assets/daybreak/source/splash-mark-*.svg), so the
// first frame is exactly the splash: a 260 pt box, the arch, the horizon, the sun at the left foot.
const ARC_LENGTH = Math.PI * 78;

/**
 * The launch: the arch draws, the sun arrives, the wordmark rises, then it hands off to Today,
 * which is already mounted underneath. A tap ends it. Under Reduce Motion it is one 150 ms
 * crossfade. It is decorative, so it is hidden from VoiceOver, and it never outlasts 1.25 s.
 */
export function LaunchOverlay({ ready, onDone, testID = 'launch-overlay' }: LaunchOverlayProps) {
  const { daylight } = useTheme();
  const reduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  const finished = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    done.current();
  };

  useEffect(() => {
    if (!ready) return;
    let frame: ReturnType<typeof requestAnimationFrame> | undefined;
    let haptic = false;
    const start = Date.now();
    const length = reduced ? launchTimeline.reducedCrossfade : launchTimeline.end;
    const tick = () => {
      const t = Date.now() - start;
      if (!reduced && !haptic && t >= launchTimeline.wordmark) {
        haptic = true;
        daylightHaptics.selection();
      }
      if (t >= length) {
        setElapsed(length);
        finish();
        return;
      }
      setElapsed(t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [ready, reduced]);

  const t = elapsed;
  const draw = reduced
    ? 1
    : clamp((t - launchTimeline.drawStart) / (launchTimeline.drawEnd - launchTimeline.drawStart));
  const angle = Math.PI * (1 - draw);
  const sun = { x: 180 + 78 * Math.cos(angle), y: 392 - 78 * Math.sin(angle) };
  const wordmark = reduced
    ? 1
    : clamp((t - launchTimeline.wordmark) / (launchTimeline.handOff - launchTimeline.wordmark));
  const fade = reduced
    ? clamp(t / launchTimeline.reducedCrossfade)
    : clamp((t - launchTimeline.handOff) / (launchTimeline.end - launchTimeline.handOff));

  return (
    <Pressable
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onPress={finish}
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: daylight.colors.background,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 1 - fade,
        },
      ]}
    >
      <View style={{ width: 260, height: 260 }}>
        <Svg width={260} height={260} viewBox="50 262 260 260">
          <Path
            d="M102 392 A78 78 0 0 1 258 392"
            fill="none"
            stroke={daylight.colors.border}
            strokeWidth={9}
            strokeLinecap="round"
          />
          {draw > 0 ? (
            <Path
              d="M102 392 A78 78 0 0 1 258 392"
              fill="none"
              stroke={daylight.colors.ink}
              strokeWidth={9}
              strokeLinecap="round"
              strokeDasharray={`${ARC_LENGTH} ${ARC_LENGTH}`}
              strokeDashoffset={ARC_LENGTH * (1 - draw)}
            />
          ) : null}
          <Path
            d="M70 426 H290"
            stroke={daylight.colors.ink}
            strokeWidth={3}
            strokeLinecap="round"
            opacity={0.14}
          />
          <Circle cx={sun.x} cy={sun.y} r={15} fill={daylight.colors.accent} />
        </Svg>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 188,
            alignItems: 'center',
            opacity: wordmark,
            transform: [{ translateY: (1 - wordmark) * 12 }],
          }}
        >
          <DayText variant="heading">POS</DayText>
        </View>
      </View>
    </Pressable>
  );
}
