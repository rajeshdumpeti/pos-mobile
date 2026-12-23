import { useRef } from 'react';
import { View } from 'react-native';
import { Banner, PlanRow, type PlanRowWhen } from '@/design-system/daylight';
import { endsLabel, friendlyTime, timeRange } from './presentation';
import type { PlanSummary } from './types';

/** What a row needs. A Today summary and a Plan day item both fit. */
export type RowItem = Pick<
  PlanSummary,
  | 'plan_item_id'
  | 'title'
  | 'scheduled_start_at'
  | 'scheduled_end_at'
  | 'timezone'
  | 'completed_at'
  | 'action'
>;
import { useRowComplete } from './useRowComplete';
import type { useReturnFocus } from './useReturnFocus';

/**
 * One item on Today: the Daylight row, its completion circle and, when completing fails, the
 * message under it. Opening the row keeps its spoken name `View <title>[, NOW|NEXT|LATER][, Priority]`.
 */
export function TodayRow({
  item,
  label,
  priority = false,
  card = false,
  highlight = false,
  statusText,
  zoneNote,
  showAnytime = true,
  timeLine = 'range',
  markOrigin,
  canOpen,
  canComplete,
  onOpen,
  divider = true,
  glass = true,
}: {
  item: RowItem;
  label?: 'NOW' | 'NEXT' | 'LATER';
  priority?: boolean;
  /** The Today list look: a star for a priority, 62 high and the time in 15 semibold. */
  card?: boolean;
  /** The one highlighted row of the Today list. */
  highlight?: boolean;
  /** Plan: a status in the small line when there is no Now or Next, for example "Past start time". */
  statusText?: string;
  /** Plan: the last part of the small line, for example "Times in Europe/Paris". */
  zoneNote?: string;
  /** An untimed row says "Anytime". Plan turns it off under its own label ("No time set"). */
  showAnytime?: boolean;
  /**
   * The time part of the small line on a list row: "range" is "1:00–1:30 PM" (Today and Anytime),
   * "until" is "Until 1:30 PM" (Plan's timeline, where the start is beside the card).
   */
  timeLine?: 'range' | 'until';
  markOrigin: ReturnType<typeof useReturnFocus>;
  canOpen: boolean;
  canComplete: boolean;
  onOpen: () => void;
  divider?: boolean;
  /** The row sits in a glass card (the list layout). On by default. */
  glass?: boolean;
}) {
  const origin = useRef<View>(null);
  const row = useRowComplete(item.plan_item_id);
  const done = Boolean(item.completed_at);
  const trailing = item.completed_at
    ? friendlyTime(item.completed_at, item.timezone)
    : item.scheduled_start_at
      ? friendlyTime(item.scheduled_start_at, item.timezone)
      : showAnytime
        ? 'Anytime'
        : undefined;
  // The list look keeps the time in the small line and the label at the right.
  const listTime = !item.scheduled_start_at
    ? showAnytime
      ? 'Anytime'
      : 'No time set'
    : timeLine === 'until'
      ? item.scheduled_end_at
        ? `Until ${endsLabel(item.scheduled_start_at, item.scheduled_end_at, item.timezone)}`
        : undefined
      : timeRange(item.scheduled_start_at, item.scheduled_end_at, item.timezone);
  const subtitle = done
    ? undefined
    : card
      ? [statusText, listTime, priority ? 'Priority' : undefined, zoneNote]
          .filter(Boolean)
          .join(' · ') || undefined
      : [
          label === 'NOW' ? 'Now' : highlight && label === 'NEXT' ? 'Next' : statusText,
          priority ? 'Priority' : undefined,
          item.scheduled_end_at
            ? `Ends ${endsLabel(item.scheduled_start_at, item.scheduled_end_at, item.timezone)}`
            : undefined,
          zoneNote,
        ]
          .filter(Boolean)
          .join(' · ') || undefined;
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
        meta={trailing ?? ''}
        trailing={trailing}
        subtitle={subtitle}
        when={label ? (label.toLowerCase() as PlanRowWhen) : undefined}
        priority={priority}
        done={done}
        glass={glass}
        card={card}
        emphasis={highlight}
        divider={divider && !failure}
        accessibilityLabel={`View ${item.title}${label ? `, ${label}` : ''}${statusText && !done ? `, ${statusText}` : ''}${priority && !done ? ', Priority' : ''}`}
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
