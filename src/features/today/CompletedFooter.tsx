import type { ReactNode } from 'react';
import { View } from 'react-native';
import { DayPressable, DayText, GlassCard, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { friendlyTime } from './presentation';
import type { PlanSummary } from './types';

export type DoneItem = Pick<
  PlanSummary,
  'plan_item_id' | 'title' | 'completed_at' | 'timezone' | 'action' | 'scheduled_start_at'
>;

/**
 * The green card under a list ("6 completed", "6 of 10"), shared by Today and Plan. It opens and
 * closes; what shows when open is passed as children. Hidden when the count is 0.
 */
export function CompletedFooter({
  count,
  total,
  open,
  onToggle,
  children,
}: {
  count: number;
  /** All the items of the day, for "N of M". Left out when it is not known. */
  total?: number;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const { daylight } = useTheme();
  if (count <= 0) return null;
  return (
    <GlassCard variant="success" radius={26} testID="completed-card">
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={`${count} completed`}
        {...(total !== undefined && total >= count
          ? { accessibilityValue: { text: `${count} of ${total}` } }
          : null)}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: 60,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingHorizontal: 16,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: daylight.colors.success,
            }}
          >
            <Icon name="check" size={15} color="onInk" strokeWidth={2.4} />
          </View>
          <DayText variant="label" color="success" style={{ fontSize: 16 }}>
            {count} completed
          </DayText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {total !== undefined && total >= count ? (
            <DayText variant="label" color="success" style={{ fontSize: 15 }}>
              {count} of {total}
            </DayText>
          ) : null}
          <Icon name={open ? 'chevUp' : 'chevDown'} size={18} color="success" />
        </View>
      </DayPressable>
      {open ? children : null}
    </GlassCard>
  );
}

/** The completed rows under the footer: a check, the title and the time it was completed. */
export function CompletedItems({
  list,
  canOpen,
  onOpen,
  extra,
}: {
  list: readonly DoneItem[];
  canOpen: (action: DoneItem['action']) => boolean;
  onOpen: (item: DoneItem) => void;
  /** Shown after the rows, for example a link to Plan for the ones that are missing. */
  extra?: ReactNode;
}) {
  const { daylight } = useTheme();
  return (
    <View
      testID="completed-rows"
      style={{
        paddingHorizontal: 16,
        paddingBottom: 8,
      }}
    >
      {list.map((item) => (
        <DayPressable
          key={item.plan_item_id}
          accessibilityRole="button"
          accessibilityLabel={`View ${item.title}`}
          accessibilityState={{ disabled: !canOpen(item.action) }}
          disabled={!canOpen(item.action)}
          onPress={() => onOpen(item)}
          style={({ pressed }) => ({
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: daylight.colors.success,
            }}
          >
            <Icon name="check" size={14} color="onInk" strokeWidth={2.4} />
          </View>
          <DayText variant="label" style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
            {item.title}
          </DayText>
          {item.completed_at ? (
            <DayText variant="label" color="textSecondary" style={{ fontSize: 14, lineHeight: 19 }}>
              {friendlyTime(item.completed_at, item.timezone)}
            </DayText>
          ) : null}
        </DayPressable>
      ))}
      {extra}
    </View>
  );
}
