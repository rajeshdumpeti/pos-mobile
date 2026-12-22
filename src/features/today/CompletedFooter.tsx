import type { ReactNode } from 'react';
import { View } from 'react-native';
import { DayPressable, DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { friendlyTime } from './presentation';
import type { PlanSummary } from './types';

export type DoneItem = Pick<
  PlanSummary,
  'plan_item_id' | 'title' | 'completed_at' | 'timezone' | 'action' | 'scheduled_start_at'
>;

/**
 * The green footer at the bottom of a list card ("6 completed"), shared by Today and Plan. It
 * opens and closes; what shows when open is passed as children. Hidden when the count is 0.
 */
export function CompletedFooter({
  count,
  open,
  onToggle,
  children,
}: {
  count: number;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const { daylight } = useTheme();
  if (count <= 0) return null;
  return (
    <>
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={`${count} completed`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: 54,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingHorizontal: 16,
          backgroundColor: daylight.colors.successSoft,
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
        <Icon name={open ? 'chevUp' : 'chevDown'} size={18} color="success" />
      </DayPressable>
      {open ? children : null}
    </>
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
        backgroundColor: daylight.colors.successSoft,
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
