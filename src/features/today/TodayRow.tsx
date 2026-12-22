import { useRef } from 'react';
import { View } from 'react-native';
import { Banner, PlanRow, type PlanRowWhen } from '@/design-system/daylight';
import { friendlyDate, friendlyTime } from './presentation';
import type { PlanSummary } from './types';
import { useRowComplete } from './useRowComplete';
import type { useReturnFocus } from './useReturnFocus';

/**
 * One item on Today: the Daylight row, its completion circle and, when completing fails, the
 * message under it. Opening the row keeps its old spoken name `View <title>[, NOW|NEXT|LATER]`.
 */
export function TodayRow({
  item,
  label,
  priority = false,
  starred = false,
  referenceDate,
  markOrigin,
  canOpen,
  canComplete,
  onOpen,
  divider = true,
  glass = false,
}: {
  item: PlanSummary;
  label?: 'NOW' | 'NEXT' | 'LATER';
  priority?: boolean;
  /** Star chip, for a priority task shown in Up Next. */
  starred?: boolean;
  referenceDate?: string;
  markOrigin: ReturnType<typeof useReturnFocus>;
  canOpen: boolean;
  canComplete: boolean;
  onOpen: () => void;
  divider?: boolean;
  /** Layered Glass: the row sits in a glass card; the NOW row gets an accent bar. */
  glass?: boolean;
}) {
  const origin = useRef<View>(null);
  const row = useRowComplete(item.plan_item_id);
  const done = Boolean(item.completed_at);
  const meta = item.completed_at
    ? `Completed at ${friendlyTime(item.completed_at, item.timezone)}`
    : item.scheduled_start_at
      ? friendlyTime(item.scheduled_start_at, item.timezone)
      : `Assigned ${friendlyDate(item.scheduled_for_date, item.timezone, referenceDate)}`;
  const failure = row.failure;
  const detail = [
    failure?.retryAfterSeconds
      ? `Wait at least ${failure.retryAfterSeconds} seconds before retrying.`
      : undefined,
    failure?.requestId ? `Support ID: ${failure.requestId}` : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <View>
      <PlanRow
        title={item.title}
        meta={meta}
        detail={
          item.scheduled_end_at
            ? `Ends ${friendlyTime(item.scheduled_end_at, item.timezone)}`
            : undefined
        }
        when={label ? (label.toLowerCase() as PlanRowWhen) : undefined}
        priority={priority}
        starred={starred}
        done={done}
        glass={glass}
        divider={divider && !failure}
        accessibilityLabel={`View ${item.title}${label ? `, ${label}` : ''}${starred && !done ? ', Priority' : ''}`}
        disabled={!canOpen}
        pressableRef={origin}
        onPress={() => {
          markOrigin(origin);
          onOpen();
        }}
        onComplete={
          canComplete && !done && !row.reviewRequired && !row.offline ? row.complete : undefined
        }
        completing={row.completing}
      />
      {failure ? (
        <Banner
          variant="error"
          message={failure.message}
          detail={detail || undefined}
          actionLabel={
            row.reviewRequired
              ? row.reviewReady
                ? 'Review latest item'
                : 'Load latest item for review'
              : undefined
          }
          onAction={
            row.reviewRequired
              ? () => {
                  if (row.reviewReady) {
                    row.acknowledgeReview();
                    markOrigin(origin);
                    onOpen();
                  } else void row.loadLatest();
                }
              : undefined
          }
        />
      ) : null}
    </View>
  );
}
