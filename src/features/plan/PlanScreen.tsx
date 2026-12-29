import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, RefreshControl, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  Banner,
  CoachCard,
  DateStrip,
  DayPressable,
  DayText,
  EmptyState,
  GlassCard,
  Icon,
  ProgressBar,
  Skeleton,
  SkeletonGroup,
  StateCard,
  type DateStripDay,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { CompletedFooter, CompletedItems } from '@/features/today/CompletedFooter';
import { reasonLine, planInsightKind } from '@/features/today/reasonLine';
import { RowBox } from '@/features/today/RowBox';
import { TodayRow } from '@/features/today/TodayRow';
import { usePlanAction } from '@/features/today/usePlanAction';
import { useReturnFocus } from '@/features/today/useReturnFocus';
import { useReducedMotion } from '@/features/today/motion';
import { NativePicker } from '@/features/today/NativePicker';
import { pickerDate } from '@/features/today/presentation';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { mapPlanningFailure, type PlanningFailure } from '@/features/today/failure';
import { dateTitle, localeFirstDay, shiftDate, validCalendarDate, weekOf } from './calendar';
import { buildPlanList, planSummaryLine, type PlanListRow } from './planList';
import { usePlanDate } from './usePlanDate';
import { freeGaps, longestGap, type Gap } from './freeTime';
import { PlanTimeline, gapTimes } from './PlanTimeline';
import { PlanMyDayCard, PlanMyDaySheet } from './PlanMyDay';
import { suggestTimes } from './daySuggestions';
import { buildTimeline } from './timeline';

function Transition({ children, duration = 230 }: { children: ReactNode; duration?: number }) {
  const { reduced } = useReducedMotion(),
    opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) return;
    opacity.setValue(0);
    const animation = Animated.timing(opacity, { toValue: 1, duration, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [opacity, reduced, duration]);
  return <Animated.View style={{ opacity, gap: 14 }}>{children}</Animated.View>;
}

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', timeZone: 'UTC' });
const longFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
/** The seven days of the week that holds `date`, starting on the locale's first day. */
function stripDays(date: string): DateStripDay[] {
  return weekOf(date, localeFirstDay()).flatMap((key) => {
    if (!key) return [];
    const at = new Date(`${key}T12:00:00Z`);
    return [
      {
        key,
        weekday: weekdayFormat.format(at),
        day: dayFormat.format(at),
        accessibilityLabel: `Show ${longFormat.format(at)}`,
      },
    ];
  });
}

/** "Your plan" and "Today" style heading: Manrope extra bold 20, normal case. */
function ListHeading({ children }: { children: string }) {
  const { daylight } = useTheme();
  return (
    <DayText
      variant="heading"
      accessibilityRole="header"
      style={{ fontFamily: daylight.type.title.fontFamily, fontSize: 20, lineHeight: 26 }}
    >
      {children}
    </DayText>
  );
}

export function PlanScreen() {
  const { daylight } = useTheme(),
    params = useLocalSearchParams<{ selectedDate?: string; jump?: string }>(),
    [timezone, setTimezone] = useState(resolveTimeZone);
  const [date, setDate] = useState(() =>
      validCalendarDate(params.selectedDate)
        ? params.selectedDate
        : timezone
          ? localDate(new Date(), timezone)
          : '',
    ),
    [picker, setPicker] = useState(false),
    [doneOpenFor, setDoneOpenFor] = useState<string>();
  const { query, data, items, connectivity, refresh, loadMore } = usePlanDate(date, timezone);
  const open = usePlanAction({ origin: 'plan', selectedDate: date }),
    dateButton = useRef<View>(null),
    mark = useReturnFocus(dateButton);
  useEffect(() => {
    if (validCalendarDate(params.selectedDate)) setDate(params.selectedDate);
  }, [params.selectedDate, params.jump]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTimezone(resolveTimeZone());
    });
    return () => subscription.remove();
  }, []);
  const failure: PlanningFailure | undefined = query.error
    ? mapPlanningFailure(query.error)
    : undefined;
  const supportId = failure?.requestId ? `Support ID: ${failure.requestId}` : undefined;
  const todayKey = timezone ? localDate(new Date(), timezone) : '';
  const awayFromToday = Boolean(date && todayKey && date !== todayKey);
  const goToday = () => {
    const zone = resolveTimeZone();
    setTimezone(zone);
    if (zone) setDate(localDate(new Date(), zone));
  };
  const empty = Boolean(data && data.summary.total === 0);
  const list = data && timezone ? buildPlanList(items, data.date_relation, timezone) : undefined;
  const summaryLine =
    data && list
      ? planSummaryLine(data.summary, data.date_relation, list, query.hasNextPage)
      : undefined;
  // The clock for free time: a new minute re-works the gaps, so "now" never goes stale.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(tick);
  }, []);
  const [planMyDayOpen, setPlanMyDayOpen] = useState(false);
  // Gaps and Plan my day need the whole day, confirmed: every page loaded, not offline, no failed refresh.
  const wholeDay =
    Boolean(data && timezone && !query.hasNextPage && !query.isFetchNextPageError && !failure) &&
    connectivity !== 'offline';
  const gaps: Gap[] = useMemo(
    () =>
      wholeDay && data && timezone
        ? freeGaps({ date, zone: timezone, relation: data.date_relation, now, items })
        : [],
    [wholeDay, data, timezone, date, now, items],
  );
  const untimed = useMemo(
    () => items.filter((item) => !item.completed_at && !item.scheduled_start_at),
    [items],
  );
  const fit = useMemo(
    () =>
      suggestTimes(
        untimed.map((item) => ({ id: item.id, title: item.title, priority: item.is_priority })),
        gaps,
      ),
    [untimed, gaps],
  );
  const planMyDay = wholeDay && untimed.length > 0 && fit.suggestions.length > 0;
  const held = useMemo(
    () => items.filter((item) => !item.completed_at && item.scheduled_start_at),
    [items],
  );
  const doneOpen = doneOpenFor === date;
  const showMore = query.hasNextPage;
  const previousWeek = date ? shiftDate(date, -7) : undefined,
    nextWeek = date ? shiftDate(date, 7) : undefined;
  // The insight card: the real title and a plain line when the item is loaded, else the server's text.
  const insight = data?.insight;
  const target = insight?.plan_item_id
    ? items.find((i) => i.id === insight.plan_item_id)
    : undefined;
  const kind = insight ? planInsightKind(insight.code) : undefined;
  const plainLine =
    insight && target && kind
      ? reasonLine(
          kind.kind,
          kind.priority,
          target.scheduled_start_at ?? insight.evidence.scheduled_start_at,
          target.timezone,
        )
      : undefined;
  const headline = target && plainLine ? target.title : insight?.recommendation;
  const reason = target && plainLine ? plainLine : insight?.reason;
  const renderRow = (entry: PlanListRow, anytime: boolean) => (
    <TodayRow
      key={entry.key}
      card
      item={entry.item}
      label={entry.label}
      priority={entry.priority}
      // In the timeline the card around the row says it.
      highlight={anytime && entry.key === list?.highlightKey}
      statusText={entry.statusText}
      zoneNote={entry.zoneNote}
      showAnytime={!anytime}
      timeLine={anytime ? 'range' : 'until'}
      markOrigin={mark}
      canOpen
      canComplete
      onOpen={() => open('plan_item.view', entry.item.plan_item_id)}
      divider={false}
    />
  );
  // The list already says what comes next, so the card says what the list can't: when there is room.
  const free = empty ? undefined : longestGap(gaps);
  const timeline = list ? buildTimeline(list.timed, gaps) : [];
  const addAtGap = (gap: Gap) => {
    mark(dateButton);
    open('plan_item.create', undefined, { startAt: gap.start });
  };
  return (
    <TabScreen
      testID="plan-screen"
      headerOrnament
      entry="plan"
      contextDate={date || undefined}
      canAdd={Boolean(data)}
      showVoice={Boolean(data)}
      refreshControl={
        <RefreshControl
          refreshing={query.isFetching && !query.isPending && !query.isFetchingNextPage}
          onRefresh={() => void refresh()}
          tintColor={daylight.colors.accent}
        />
      }
    >
      <ShellHeader
        title="Plan"
        hideTitle
        titleAccessory={
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              flexShrink: 1,
              maxWidth: '100%',
            }}
          >
            <DayPressable
              ref={dateButton}
              accessibilityRole="button"
              accessibilityLabel={`Choose Plan date, ${date}`}
              disabled={!timezone}
              onPress={() => {
                mark(dateButton);
                setPicker(true);
              }}
              style={({ pressed }) => ({
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                flexShrink: 1,
                opacity: !timezone ? 0.5 : pressed ? 0.7 : 1,
              })}
            >
              <DayText
                variant="heading"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                style={{
                  fontFamily: daylight.type.title.fontFamily,
                  fontSize: 25,
                  lineHeight: 30,
                  flexShrink: 1,
                }}
              >
                {date && todayKey ? dateTitle(date, todayKey) : 'Choose date'}
              </DayText>
              <View style={{ flexShrink: 0 }}>
                <Icon name="chevDown" size={20} color="textSecondary" />
              </View>
            </DayPressable>
            {awayFromToday ? (
              <DayPressable
                accessibilityRole="button"
                accessibilityLabel="Today"
                onPress={goToday}
                style={({ pressed }) => ({
                  minHeight: 44,
                  paddingHorizontal: 8,
                  justifyContent: 'center',
                  flexShrink: 0,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <DayText variant="label" color="accentStrong">
                  Today
                </DayText>
              </DayPressable>
            ) : null}
          </View>
        }
      />
      {date && date !== '' ? (
        <DateStrip
          days={stripDays(date)}
          selectedKey={date}
          onSelect={setDate}
          onPrevious={() => previousWeek && setDate(previousWeek)}
          onNext={() => nextWeek && setDate(nextWeek)}
          previousDisabled={!previousWeek}
          nextDisabled={!nextWeek}
          previousLabel="Previous week"
          nextLabel="Next week"
        />
      ) : null}
      {!timezone && (
        <StateCard
          tone="notice"
          title="Timezone unavailable"
          body="Check your device timezone to load Plan."
          actionLabel="Try again"
          onAction={() => {
            const zone = resolveTimeZone();
            setTimezone(zone);
            if (zone && !date) setDate(localDate(new Date(), zone));
          }}
        />
      )}
      {timezone && !data && query.isPending && connectivity !== 'offline' && (
        <View style={{ gap: 14 }}>
          <SkeletonGroup accessibilityLabel="Loading Plan Insight">
            <Skeleton height={140} radius="coach" />
          </SkeletonGroup>
          <SkeletonGroup accessibilityLabel="Loading daily summary">
            <Skeleton height={80} radius="summary" />
          </SkeletonGroup>
          <SkeletonGroup accessibilityLabel="Loading selected-date items">
            <Skeleton height={180} radius="coach" />
          </SkeletonGroup>
        </View>
      )}
      {!data && (failure || connectivity === 'offline') && (
        <StateCard
          tone={connectivity === 'offline' ? 'notice' : 'error'}
          icon={connectivity === 'offline' ? 'wifi' : undefined}
          title={connectivity === 'offline' ? 'You’re offline' : 'Plan is unavailable'}
          body={
            connectivity === 'offline' ? 'Connect and retry to load this date.' : failure!.message
          }
          actionLabel="Try again"
          onAction={() => void refresh()}
          referenceText={connectivity === 'offline' ? undefined : supportId}
        />
      )}
      {data && list && insight && (
        <Transition key={date}>
          {(failure || connectivity === 'offline' || query.isFetching) && (
            <Banner
              variant={connectivity === 'offline' ? 'offline' : failure ? 'error' : 'notice'}
              alert={Boolean(failure) && connectivity !== 'offline'}
              message={
                connectivity === 'offline'
                  ? 'Offline · showing confirmed information for this date'
                  : failure
                    ? 'Refresh failed · showing confirmed information for this date'
                    : 'Refreshing this date…'
              }
              detail={supportId}
              actionLabel={
                !query.isFetching
                  ? query.isFetchNextPageError && failure?.kind === 'validation'
                    ? 'Reload date from first page'
                    : 'Retry refresh'
                  : undefined
              }
              onAction={() => void refresh()}
            />
          )}
          {planMyDay ? (
            <PlanMyDayCard
              count={untimed.length}
              fits={fit.suggestions.length}
              onPress={() => setPlanMyDayOpen(true)}
            />
          ) : free ? (
            <CoachCard
              glass
              label="Your day"
              headline={`You’re free from ${gapTimes(free, timezone!)}`}
              reason={`Your longest free time ${awayFromToday ? 'on this day' : 'today'}.`}
              actionLabel="Plan something"
              onAction={() => addAtGap(free)}
            />
          ) : (
            <CoachCard
              glass
              label="Plan Insight"
              headline={headline ?? ''}
              reason={reason ?? ''}
              {...(insight.state !== 'unavailable' && insight.state !== 'error' && insight.action
                ? {
                    actionLabel:
                      insight.action === 'plan_item.create' ? 'Add to this day' : 'Open task',
                    onAction: () => {
                      mark(dateButton);
                      open(insight.action!, insight.plan_item_id);
                    },
                  }
                : {})}
            />
          )}
          {!empty && (
            <GlassCard radius={24} style={{ padding: 16, gap: 10 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <DayText variant="heading" style={{ flexShrink: 1, fontSize: 24, lineHeight: 30 }}>
                  {data.summary.completed} of {data.summary.total} done
                </DayText>
                {data.summary.completion_percentage !== null ? (
                  <DayText variant="heading" style={{ fontSize: 24, lineHeight: 30 }}>
                    {data.summary.completion_percentage}%
                  </DayText>
                ) : null}
              </View>
              <ProgressBar
                value={(data.summary.completion_percentage ?? 0) / 100}
                accessibilityLabel="Progress for this day"
                valueText={`${data.summary.completion_percentage ?? 0} percent`}
              />
            </GlassCard>
          )}
          {empty && (
            <EmptyState
              glass
              title="No items assigned to this date"
              body="Add a plan item when you’re ready."
            />
          )}
          {!empty && (
            <View style={{ gap: 8 }}>
              <View style={{ gap: 2 }}>
                <ListHeading>Your plan</ListHeading>
                {summaryLine ? (
                  <DayText
                    variant="body"
                    color="textSecondary"
                    style={{ fontSize: 14 }}
                    accessibilityLiveRegion="polite"
                  >
                    {summaryLine}
                  </DayText>
                ) : null}
              </View>
              <View style={{ gap: 8 }}>
                {(list.timed.length > 0 || list.anytime.length > 0 || showMore) && (
                  <View style={{ gap: 8 }}>
                    {timeline.length > 0 && (
                      <PlanTimeline
                        entries={timeline}
                        zone={timezone!}
                        highlightKey={list.highlightKey}
                        renderTask={(row) => renderRow(row, false)}
                        onGap={addAtGap}
                      />
                    )}
                    {list.anytime.length > 0 && (
                      <DayText
                        variant="label"
                        color="textSecondary"
                        style={{
                          fontSize: 14,
                          paddingHorizontal: 14,
                          paddingTop: 10,
                          paddingBottom: 2,
                        }}
                      >
                        Anytime
                      </DayText>
                    )}
                    {list.anytime.length > 0 && (
                      <RowBox>{list.anytime.map((entry) => renderRow(entry, true))}</RowBox>
                    )}
                    {showMore && (
                      <RowBox>
                        <DayPressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            query.isFetchingNextPage ? 'Loading more items' : 'Show more'
                          }
                          accessibilityState={{
                            busy: query.isFetchingNextPage,
                            disabled:
                              query.isFetching ||
                              connectivity === 'offline' ||
                              Boolean(query.isFetchNextPageError && failure?.kind === 'validation'),
                          }}
                          disabled={
                            query.isFetching ||
                            connectivity === 'offline' ||
                            Boolean(query.isFetchNextPageError && failure?.kind === 'validation')
                          }
                          onPress={() => void loadMore()}
                          style={({ pressed }) => ({
                            minHeight: 44,
                            justifyContent: 'center',
                            paddingHorizontal: 14,
                            opacity: pressed ? 0.7 : 1,
                          })}
                        >
                          <DayText variant="label" color="accentStrong">
                            {query.isFetchingNextPage ? 'Loading more…' : 'Show more'}
                          </DayText>
                        </DayPressable>
                      </RowBox>
                    )}
                  </View>
                )}
                {data.summary.completed > 0 && (
                  <CompletedFooter
                    count={data.summary.completed}
                    total={data.summary.total}
                    open={doneOpen}
                    onToggle={() => setDoneOpenFor(doneOpen ? undefined : date)}
                  >
                    <CompletedItems
                      list={list.done}
                      canOpen={() => true}
                      onOpen={(item) => open('plan_item.view', item.plan_item_id)}
                    />
                  </CompletedFooter>
                )}
              </View>
            </View>
          )}
        </Transition>
      )}
      {planMyDayOpen && timezone && data ? (
        <PlanMyDaySheet
          visible
          onClose={() => setPlanMyDayOpen(false)}
          zone={timezone}
          tasks={untimed}
          suggestions={fit.suggestions}
          held={held}
          now={() => new Date()}
          onSaved={() => void refresh()}
        />
      ) : null}
      {picker && timezone && (
        <NativePicker
          mode="date"
          value={pickerDate(date, timezone)}
          zone={timezone}
          label="Choose Plan date"
          onConfirm={(value) => setDate(localDate(value, timezone))}
          onConfirmWall={(wall) => setDate(wall.date)}
          onClose={() => setPicker(false)}
        />
      )}
    </TabScreen>
  );
}
