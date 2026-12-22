import { useEffect } from 'react';
import { View } from 'react-native';
import { DayPressable, DayText, Icon } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { usePlanDate } from '@/features/plan/usePlanDate';
import { friendlyTime } from './presentation';
import type { PlanSummary } from './types';

type Done = Pick<
  PlanSummary,
  'plan_item_id' | 'title' | 'completed_at' | 'timezone' | 'action' | 'scheduled_start_at'
>;

/**
 * The completed items under the green footer of Today's card. They are loaded with the same hook
 * as Plan and the "Your day so far" sheet (every page), only while the footer is open. Until
 * they have loaded, or if loading fails or the phone is offline, the wins Today already has are
 * shown instead, and a link to Plan stands in for the ones that are missing.
 */
export function CompletedRows({
  date,
  timezone,
  wins,
  total,
  canOpen,
  onOpen,
  onOpenPlan,
}: {
  date: string;
  timezone: string;
  /** The wins Today already has (the fallback). */
  wins: readonly Done[];
  /** How many items are completed in all. */
  total: number;
  canOpen: (action: Done['action']) => boolean;
  onOpen: (item: Done) => void;
  onOpenPlan: () => void;
}) {
  const { daylight } = useTheme();
  const { query, items, loadMore } = usePlanDate(date, timezone);
  // Every page, one after the other.
  useEffect(() => {
    if (query.hasNextPage && !query.isFetching) void loadMore();
  }, [query.hasNextPage, query.isFetching, loadMore]);
  const loaded = query.isSuccess && !query.hasNextPage && !query.isFetchingNextPage;
  const list: Done[] = loaded
    ? items
        .filter((item) => item.completed_at)
        .sort((a, b) => Date.parse(a.completed_at!) - Date.parse(b.completed_at!))
        .map((item) => ({
          plan_item_id: item.id,
          title: item.title,
          completed_at: item.completed_at,
          timezone: item.timezone,
          action: item.action,
          scheduled_start_at: item.scheduled_start_at,
        }))
    : [...wins];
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
      {list.length < total ? (
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel="Open Plan"
          onPress={onOpenPlan}
          style={({ pressed }) => ({
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <DayText variant="label" color="accentStrong">
            Open Plan
          </DayText>
          <Icon name="chev" size={16} color="textSecondary" />
        </DayPressable>
      ) : null}
    </View>
  );
}
