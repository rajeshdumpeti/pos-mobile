import { View } from 'react-native';
import { BottomSheet, DayText, RoundButton } from '@/design-system/daylight';
import { useReducedMotion } from '@/design-system/daylight/motion';
import { useTheme } from '@/design-system/theme';
import { historyLine } from '../logic/words';
import { GLASS_COUNT, type Water } from '../types';
import { WaterReminderSwitch, type BeforeAsking } from './WaterSwitches';
import { WaterGlass } from './WaterGlass';

const weekday = (date: string, style: 'short' | 'long') =>
  new Intl.DateTimeFormat('en-US', { weekday: style, timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

/** The last 7 days as 7 glasses, each filled to how much was drunk that day. */
export function HistorySheet({
  visible,
  days,
  onClose,
  beforeAsking,
}: {
  visible: boolean;
  days: Water['days'];
  onClose: () => void;
  beforeAsking?: BeforeAsking;
}) {
  const { colors } = useTheme().daylight;
  const reduced = useReducedMotion();
  const counts = days.map((day) => day.filled_count);
  const total = counts.reduce((sum, count) => sum + count, 0);
  return (
    <BottomSheet
      visible={visible}
      accessibilityLabel="Water history"
      glass
      dismissOnBackdrop
      onRequestClose={onClose}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <DayText variant="cardTitle" accessibilityRole="header" style={{ flex: 1 }}>
          Your last 7 days
        </DayText>
        <RoundButton icon="close" tone="soft" accessibilityLabel="Close" onPress={onClose} />
      </View>
      <View
        accessible
        accessibilityLabel={`${total} ${total === 1 ? 'glass' : 'glasses'} in 7 days`}
        style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}
      >
        <DayText variant="metric" style={{ fontSize: 38, lineHeight: 42 }}>
          {total}
        </DayText>
        <DayText color="textSecondary">{total === 1 ? 'glass' : 'glasses'}</DayText>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {days.map((day, index) => {
          const today = index === days.length - 1;
          return (
            <View
              key={day.local_date}
              accessible
              accessibilityLabel={`${today ? 'Today' : weekday(day.local_date, 'long')}, ${day.filled_count} of ${GLASS_COUNT} glasses`}
              style={{ flex: 1, alignItems: 'center', gap: 2 }}
            >
              <WaterGlass
                size={40}
                level={day.filled_count / GLASS_COUNT}
                delay={200 + index * 70}
                reduced={reduced}
              />
              <DayText variant="label" maxFontSizeMultiplier={1.4}>
                {day.filled_count}
              </DayText>
              <DayText
                variant="caption"
                color={today ? 'accentStrong' : 'textSecondary'}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                {today ? 'Today' : weekday(day.local_date, 'short')}
              </DayText>
            </View>
          );
        })}
      </View>
      <View style={{ borderRadius: 18, padding: 14, backgroundColor: colors.duskSoft }}>
        <DayText variant="label">{historyLine(counts)}</DayText>
      </View>
      <WaterReminderSwitch beforeAsking={beforeAsking} />
    </BottomSheet>
  );
}
