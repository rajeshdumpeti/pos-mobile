import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, View, findNodeHandle } from 'react-native';
import {
  Banner,
  Button,
  DayPressable,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  ModalGlassField,
  ProgressBar,
  Skeleton,
  SkeletonGroup,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { usePlanDate } from '@/features/plan/usePlanDate';
import { listsMatchScore, progressLine, splitDay } from './dayProgress';
import { useReducedMotion } from './motion';
import { TodayRow } from './TodayRow';
import type { PlanAction, TodayResource } from './types';

type Props = {
  visible: boolean;
  score: TodayResource['score'];
  /** Today's local date and time zone: the same day the score is about. */
  localDate: string;
  timezone: string;
  canOpen: (action: PlanAction) => boolean;
  canComplete: boolean;
  onClose: () => void;
  /** Closes the sheet, then opens the item. */
  onOpenItem: (id: string) => void;
  /** Refetches Today, used once when the lists and the score disagree. */
  onRefreshToday: () => void;
  onReturnFocus: () => void;
};

/**
 * "Your day so far": the numbers from Today's score, the items left and the items done. The items
 * come from the same hook as Plan, only while the sheet is open, every page of them.
 */
export function ScoreBreakdown({ visible, onClose, onReturnFocus, ...rest }: Props) {
  const { daylight } = useTheme(),
    { colors, sizes } = daylight,
    heading = useRef<View>(null),
    { reduced } = useReducedMotion();
  const close = () => {
    onClose();
    requestAnimationFrame(onReturnFocus);
  };
  return (
    <Modal
      visible={visible}
      animationType={reduced ? 'fade' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={close}
      onDismiss={onReturnFocus}
      onShow={() => {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }}
    >
      <ModalGlassField>
        <DayScreen tabBar={false}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <View
              ref={heading}
              accessible
              accessibilityRole="header"
              accessibilityLabel="Your day so far"
              style={{ flexShrink: 1 }}
            >
              <DayText variant="cardTitle">Your day so far</DayText>
            </View>
            <DayPressable
              accessibilityRole="button"
              accessibilityLabel="Close score breakdown"
              onPress={close}
              style={({ pressed }) => ({
                width: sizes.minTouchTarget,
                height: sizes.minTouchTarget,
                borderRadius: sizes.minTouchTarget / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.surfaceMuted,
                opacity: pressed ? 0.86 : 1,
              })}
            >
              <Icon name="close" size={20} />
            </DayPressable>
          </View>
          {visible ? <SheetBody {...rest} onClose={close} /> : null}
        </DayScreen>
      </ModalGlassField>
    </Modal>
  );
}

/** Mounted only while the sheet is open, so the day's items are loaded only then. */
function SheetBody({
  score,
  localDate,
  timezone,
  canOpen,
  canComplete,
  onOpenItem,
  onRefreshToday,
}: Omit<Props, 'visible' | 'onReturnFocus'>) {
  const { query, items, connectivity, refresh, loadMore } = usePlanDate(localDate, timezone);
  // Every page, one after the other.
  useEffect(() => {
    if (query.hasNextPage && !query.isFetching) void loadMore();
  }, [query.hasNextPage, query.isFetching, loadMore]);

  const offline = connectivity === 'offline';
  const hasData = Boolean(query.data);
  const loading =
    !offline &&
    !query.isError &&
    (query.isPending || query.hasNextPage || query.isFetchingNextPage);
  const day = splitDay(items);
  const loaded = hasData && !loading;
  const matches = listsMatchScore({ left: day.left.length, done: day.done.length }, score);
  // The lists and the score should always agree. If they do not, fetch both again once.
  const [retried, setRetried] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    if (matches) {
      if (retried) setRetried(false);
      return;
    }
    if (retried || query.isFetching) return;
    setRetried(true);
    void refresh();
    onRefreshToday();
  }, [loaded, matches, retried, query.isFetching, refresh, onRefreshToday]);
  const failed = (!loading && !hasData) || (loaded && !matches && retried && !query.isFetching);
  const retry = () => {
    setRetried(false);
    void refresh();
    onRefreshToday();
  };

  const { numerator, denominator, percentage } = score;
  return (
    <>
      {denominator > 0 ? (
        <View style={{ gap: 10 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
            }}
          >
            <DayText variant="display" style={{ flexShrink: 1, fontSize: 40, lineHeight: 46 }}>
              {numerator} of {denominator} done
            </DayText>
            <DayText variant="label" color="textSecondary" style={{ paddingBottom: 6 }}>
              Score {percentage}%
            </DayText>
          </View>
          <ProgressBar
            value={(percentage ?? 0) / 100}
            accessibilityLabel="Today’s score"
            valueText={`${percentage} percent`}
          />
        </View>
      ) : null}
      <DayText variant="body" color="textSecondary">
        {progressLine(numerator, denominator)}
      </DayText>

      {denominator > 0 && loading ? (
        <SkeletonGroup accessibilityLabel="Loading your items" style={{ gap: 12 }}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Skeleton circle height={26} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton height={14} width="60%" radius="chip" />
                <Skeleton height={11} width="35%" radius="chip" />
              </View>
            </View>
          ))}
        </SkeletonGroup>
      ) : null}

      {denominator > 0 && failed ? (
        <View style={{ gap: 10 }}>
          <Banner
            variant={offline ? 'offline' : 'error'}
            alert
            message="We couldn’t load your items."
          />
          <Button label="Try again" variant="secondary" onPress={retry} />
        </View>
      ) : null}

      {denominator > 0 && loaded && !failed ? (
        <>
          {day.left.length > 0 ? (
            <View style={{ gap: 8 }}>
              <DayText variant="heading" accessibilityRole="header">
                {day.left.length} left
              </DayText>
              <GlassCard radius={26} style={{ padding: 6 }}>
                {day.left.map((row, index) => (
                  <TodayRow
                    key={row.item.plan_item_id}
                    item={row.item}
                    label={row.label}
                    priority={row.priority}
                    markOrigin={() => undefined}
                    canOpen={canOpen(row.item.action)}
                    canComplete={canComplete}
                    onOpen={() => onOpenItem(row.item.plan_item_id)}
                    divider={index < day.left.length - 1}
                  />
                ))}
              </GlassCard>
            </View>
          ) : null}
          {day.done.length > 0 ? (
            <View style={{ gap: 8 }}>
              <DayText variant="heading" accessibilityRole="header">
                {day.done.length} done
              </DayText>
              <GlassCard radius={26} style={{ padding: 6 }}>
                {day.done.map((row, index) => (
                  <TodayRow
                    key={row.item.plan_item_id}
                    item={row.item}
                    markOrigin={() => undefined}
                    canOpen={canOpen(row.item.action)}
                    canComplete={false}
                    onOpen={() => onOpenItem(row.item.plan_item_id)}
                    divider={index < day.done.length - 1}
                  />
                ))}
              </GlassCard>
            </View>
          ) : null}
        </>
      ) : null}

      <DayText variant="support" color="textSecondary" style={{ paddingTop: 4 }}>
        Your score is items done out of items planned for today. Every item counts the same.
      </DayText>
    </>
  );
}
