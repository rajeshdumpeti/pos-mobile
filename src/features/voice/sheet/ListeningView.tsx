import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, DayText, MicCore } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { voiceCopy } from '../copy';
import { VOICE_LIMITS } from '../session/controller';

const SIZE = 132;
const STROKE = 6;

/** Live words and a 30-second countdown ring around the breathing mic. Words stay on screen only. */
export function ListeningView({
  started,
  words,
  hint = voiceCopy.listening.hint,
  children,
  onStop,
  onCancel,
}: {
  /** Epoch ms when listening began; null while the microphone is still starting. */
  started: number | null;
  words: string;
  /** What to say, until the first word arrives. */
  hint?: string;
  /** What was understood until now. */
  children?: ReactNode;
  onStop: () => void;
  onCancel: () => void;
}) {
  const { daylight } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (started === null) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [started]);
  const elapsed = started === null ? 0 : Math.max(0, now - started);
  const left = Math.max(0, VOICE_LIMITS.maxDurationMs - elapsed);
  const seconds = Math.ceil(left / 1000);
  const radius = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <View style={{ gap: 16, alignItems: 'center' }}>
      <DayText variant="heading" accessibilityRole="header">
        {voiceCopy.listening.label}
      </DayText>
      <View
        accessible
        accessibilityRole="timer"
        accessibilityLabel={`${seconds} seconds left`}
        style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}
      >
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={radius}
            stroke={daylight.colors.track}
            strokeWidth={STROKE}
            fill="none"
          />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={radius}
            stroke={daylight.colors.accent}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - left / VOICE_LIMITS.maxDurationMs)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <MicCore size={84} active={started !== null} />
      </View>
      <DayText variant="caption" color="textTertiary">
        {seconds}s
      </DayText>
      <View style={{ minHeight: 56, alignSelf: 'stretch', alignItems: 'center' }}>
        <DayText
          variant="bodyLarge"
          color={words ? 'textPrimary' : 'textSecondary'}
          style={{ textAlign: 'center' }}
          accessibilityLabel={words ? `Heard so far: ${words}` : hint}
        >
          {words || hint}
        </DayText>
      </View>
      {children}
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        <Button label={voiceCopy.listening.stop} onPress={onStop} />
        <Button label={voiceCopy.listening.cancel} variant="text" onPress={onCancel} />
      </View>
    </View>
  );
}
