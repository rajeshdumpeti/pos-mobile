import { useEffect } from 'react';
import { DayPressable, DayText, Icon } from '@/design-system/daylight';
import { usePlanDate } from '@/features/plan/usePlanDate';
import { CompletedItems, type DoneItem as Done } from './CompletedFooter';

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
    <CompletedItems
      list={list}
      canOpen={canOpen}
      onOpen={onOpen}
      extra={
        list.length < total ? (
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
        ) : null
      }
    />
  );
}
