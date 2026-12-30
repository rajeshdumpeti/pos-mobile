import { useEffect, useRef, useState, type Ref } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { DayText, GlassCard, SegmentedControl, useReducedMotion } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Appear } from '@/features/workout/components/Appear';
import { Touch } from '@/features/workout/components/Touch';
import { sunColors, type SunKind } from '../art';
import { isUnknown, type SunDay, type SunPart } from '../logic/sun';
import { SunChart } from './SunChart';

export const weekday = (date: string, style: 'short' | 'long') =>
  new Intl.DateTimeFormat(undefined, { weekday: style, timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

export type SunMode = 'today' | 'week';

/** The day as a sun, and the last 7 days as 7 small suns. */
export function SunCard({
  mode,
  onMode,
  days,
  done,
  total,
  arriveIn,
  chartRef,
  onPart,
  onDay,
}: {
  mode: SunMode;
  onMode: (mode: SunMode) => void;
  /** The last 7 days, today last. */
  days: readonly SunDay[];
  done: number;
  total: number;
  /** A light is on its way: the new ray and number wait for it. */
  arriveIn: number;
  chartRef?: Ref<View>;
  onPart: (kind: SunKind) => void;
  onDay: (index: number) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.3 || width < 340;
  const size = stacked ? 178 : Math.min(178, Math.round((width - 76) * 0.54));
  const parts = days.at(-1)?.parts ?? [];
  const shown = useArrival(done, arriveIn);
  return (
    <GlassCard radius={24} testID="sun-card" style={{ padding: 14, gap: 12 }}>
      <SegmentedControl
        options={[
          { key: 'today', label: 'Today' },
          { key: 'week', label: '7 days', accessibilityLabel: 'The last 7 days' },
        ]}
        selectedKey={mode}
        onSelect={onMode}
      />
      {mode === 'today' ? (
        <Appear key="today">
          <View
            style={{
              flexDirection: stacked ? 'column' : 'row',
              alignItems: 'center',
              gap: stacked ? 8 : 12,
            }}
          >
            <View
              ref={chartRef}
              collapsable={false}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Your sun. ${total > 0 ? `${done} of ${total} done. ` : ''}${parts
                .map((part) => `${part.name}: ${part.line}`)
                .join('. ')}`}
              style={{
                width: size,
                height: size,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View style={{ position: 'absolute' }}>
                <SunChart parts={parts} size={size} delay={arriveIn} />
              </View>
              {total > 0 ? (
                <>
                  <DayText
                    variant="metric"
                    maxFontSizeMultiplier={1.2}
                    style={{ fontSize: size * 0.2, lineHeight: size * 0.22 }}
                  >
                    {shown}
                  </DayText>
                  <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.1}>
                    {`of ${total}`}
                  </DayText>
                  <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.1}>
                    done
                  </DayText>
                </>
              ) : null}
            </View>
            <View style={stacked ? { alignSelf: 'stretch' } : { flex: 1 }}>
              {parts.map((part) => (
                <Touch
                  key={part.kind}
                  accessibilityRole="button"
                  accessibilityLabel={`${part.name}, ${part.line}`}
                  onPress={() => onPart(part.kind)}
                  radius={14}
                  style={{ minHeight: 48, paddingHorizontal: 6, justifyContent: 'center' }}
                >
                  <PartWords part={part} />
                </Touch>
              ))}
            </View>
          </View>
        </Appear>
      ) : (
        <Appear key="week">
          <View style={{ flexDirection: 'row' }}>
            {days.map((day, index) => (
              <WeekSun
                key={day.date}
                day={day}
                today={index === days.length - 1}
                size={Math.min(44, Math.floor((width - 76) / 7) - 4)}
                onPress={() => onDay(index)}
              />
            ))}
          </View>
        </Appear>
      )}
    </GlassCard>
  );
}

export function PartWords({ part }: { part: SunPart }) {
  const { daylight } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 3,
          marginTop: 5,
          backgroundColor: sunColors[daylight.mode][part.kind],
        }}
      />
      <View style={{ flex: 1 }}>
        <DayText variant="label">{part.name}</DayText>
        <DayText variant="support" color="textSecondary">
          {part.line}
        </DayText>
      </View>
    </View>
  );
}

function WeekSun({
  day,
  today,
  size,
  onPress,
}: {
  day: SunDay;
  today: boolean;
  size: number;
  onPress: () => void;
}) {
  const unknown = isUnknown(day);
  const name = today ? 'Today' : weekday(day.date, 'long');
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${
        unknown
          ? 'Nothing logged'
          : day.parts.map((part) => `${part.name}: ${part.line}`).join('. ')
      }`}
      onPress={onPress}
      outerStyle={{ flex: 1 }}
      radius={14}
      style={{ minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 6 }}
    >
      <SunChart parts={day.parts} size={size} small unknown={unknown && !today} />
      <DayText
        variant="caption"
        color={today ? 'textPrimary' : 'textSecondary'}
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
      >
        {weekday(day.date, 'short')}
      </DayText>
    </Touch>
  );
}

/** The number in the middle changes when the light arrives, not before. */
function useArrival(value: number, arriveIn: number) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const wait = useRef(arriveIn);
  wait.current = reduced ? 0 : arriveIn;
  useEffect(() => {
    if (!wait.current) {
      setShown(value);
      return;
    }
    const timer = setTimeout(() => setShown(value), wait.current);
    return () => clearTimeout(timer);
  }, [value]);
  return shown;
}
