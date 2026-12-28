import { useEffect, useRef } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { DayText, ProgressBar, daylightHaptics } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useClock } from '@/lib/time/useClock';
import { Touch } from './Touch';

/** "Rest is over" stays this long, for someone who looks up a little later. */
const OVER_MS = 20_000;
export const restClock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The rest between two sets. It follows the clock, so it is right after the phone was locked. */
export function RestBar({
  until,
  seconds,
  onMore,
  onEnd,
}: {
  until: number;
  seconds: number;
  onMore: () => void;
  onEnd: () => void;
}) {
  const { colors } = useTheme().daylight;
  const now = useClock(true, until);
  const left = until - now;
  const over = left <= 0;
  const said = useRef(over);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!over) {
      said.current = false;
      return;
    }
    if (left < -OVER_MS) return end.current();
    if (said.current) return;
    said.current = true;
    daylightHaptics.success();
    AccessibilityInfo.announceForAccessibility('Rest is over');
  }, [left, over]);
  const button = (label: string, spoken: string, onPress: () => void) => (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      radius={22}
      style={{
        minHeight: 44,
        minWidth: 58,
        paddingHorizontal: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
      }}
    >
      <DayText variant="label" maxFontSizeMultiplier={1.5}>
        {label}
      </DayText>
    </Touch>
  );
  return (
    <View
      testID="rest-bar"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}
    >
      <View style={{ flex: 1, gap: 5 }}>
        <DayText variant="support" color={over ? 'success' : 'textSecondary'}>
          {over ? 'Rest is over. Go when you’re ready.' : 'Rest'}
        </DayText>
        <ProgressBar
          value={over ? 0 : left / (Math.max(seconds, left / 1000) * 1000)}
          accessibilityLabel="Rest"
          valueText={over ? 'over' : `${Math.ceil(left / 1000)} seconds left`}
          height={7}
        />
      </View>
      {over ? null : (
        <DayText
          variant="heading"
          accessibilityElementsHidden
          importantForAccessibility="no"
          maxFontSizeMultiplier={1.4}
          style={{ minWidth: 50, textAlign: 'right', fontVariant: ['tabular-nums'] }}
        >
          {restClock(left)}
        </DayText>
      )}
      {over ? null : button('+30 s', '30 seconds more', onMore)}
      {button(over ? 'OK' : 'Skip', over ? 'Close the rest' : 'Skip the rest', onEnd)}
    </View>
  );
}
