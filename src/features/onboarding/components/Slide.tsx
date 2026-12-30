import { useRef, useState } from 'react';
import { PanResponder, View, type AccessibilityActionEvent } from 'react-native';
import { DayText, RoundButton, daylightHaptics } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { Scale } from '../logic/about';

const THUMB = 28;

/** The nearest whole step inside the scale. */
export function onScale(value: number, { min, max, step }: Scale): number {
  return Math.min(max, Math.max(min, min + Math.round((value - min) / step) * step));
}

/**
 * A number to slide, with − and + for the last bit. Nothing counts until it was touched, so nobody
 * saves a number that isn't theirs.
 */
export function Slide({
  label,
  value,
  scale,
  words,
  onChange,
}: {
  label: string;
  value: number | null;
  scale: Scale;
  words: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme().daylight;
  const [width, setWidth] = useState(0);
  const shown = value ?? scale.start;
  const set = (next: number) => {
    const clean = onScale(next, scale);
    if (clean === value) return;
    daylightHaptics.selection();
    onChange(clean);
  };
  // The responder is made once, so it reads the newest values from here.
  const now = useRef({ set, width, shown, scale });
  now.current = { set, width, shown, scale };
  const from = useRef(0);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, { dx, dy }) => Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => {
        from.current = now.current.shown;
      },
      onPanResponderMove: (_event, { dx }) => {
        const { width: wide, scale: on } = now.current;
        if (wide > THUMB && Math.abs(dx) > 2)
          now.current.set(from.current + (dx / (wide - THUMB)) * (on.max - on.min));
      },
      onPanResponderRelease: ({ nativeEvent }, { dx, dy }) => {
        const { width: wide, scale: on } = now.current;
        if (wide <= THUMB || Math.abs(dx) > 2 || Math.abs(dy) > 8) return;
        // A tap goes there at once.
        const part = (nativeEvent.locationX - THUMB / 2) / (wide - THUMB);
        now.current.set(on.min + part * (on.max - on.min));
      },
    }),
  ).current;
  const part = (shown - scale.min) / (scale.max - scale.min);
  const left = part * Math.max(0, width - THUMB);
  const act = ({ nativeEvent }: AccessibilityActionEvent) =>
    set(shown + (nativeEvent.actionName === 'increment' ? scale.step : -scale.step));
  const text = value === null ? 'Not set' : words(value);
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}
      >
        <DayText variant="label" color="textSecondary">
          {label}
        </DayText>
        <DayText
          variant={value === null ? 'label' : 'title'}
          color={value === null ? 'textSecondary' : 'textPrimary'}
          testID={`slide-${label}`}
        >
          {text}
        </DayText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <RoundButton
          icon="minus"
          tone="soft"
          accessibilityLabel={`Less, ${label}`}
          onPress={() => set(shown - scale.step)}
        />
        <View
          {...pan.panHandlers}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ min: scale.min, max: scale.max, now: shown, text }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={act}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          style={{ flex: 1, height: 44, justifyContent: 'center' }}
        >
          {/* Children never take the touch, so its place is always measured from the track. */}
          <View pointerEvents="none" style={{ justifyContent: 'center', height: 44 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.track }} />
            <View
              style={{
                position: 'absolute',
                height: 8,
                width: left + THUMB / 2,
                borderRadius: 4,
                backgroundColor: value === null ? 'transparent' : colors.accent,
              }}
            />
            <View
              style={{
                position: 'absolute',
                left,
                width: THUMB,
                height: THUMB,
                borderRadius: THUMB / 2,
                borderWidth: 3,
                borderColor: value === null ? colors.circleRing : colors.accent,
                backgroundColor: colors.surface,
              }}
            />
          </View>
        </View>
        <RoundButton
          icon="plus"
          tone="soft"
          accessibilityLabel={`More, ${label}`}
          onPress={() => set(shown + scale.step)}
        />
      </View>
    </View>
  );
}
