import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, RefreshControl, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  Button,
  CoachCard,
  DateStrip,
  DayPressable,
  DayScreen,
  DayText,
  EmptyState,
  FloatingActions,
  Icon,
  PlanCard,
  Skeleton,
  SkeletonGroup,
  StateCard,
  floatingChromeLayout,
  type DateStripDay,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { usePlanAction } from '@/features/today/usePlanAction';
import { useVoiceEntryAction } from '@/features/voice/VoiceEntryButton';
import { useReturnFocus } from '@/features/today/useReturnFocus';
import { useReducedMotion } from '@/features/today/motion';
import { NativePicker } from '@/features/today/NativePicker';
import { friendlyTime, friendlyCompletion, pickerDate } from '@/features/today/presentation';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { mapPlanningFailure, type PlanningFailure } from '@/features/today/failure';
import { adjacentDate, validCalendarDate } from './calendar';
import { usePlanDate } from './usePlanDate';
import type { PlanDayItem, PlanDateResource } from './validation';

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

function statusLabel(item: PlanDayItem, relation: PlanDateResource['date_relation']) {
  if (item.completed_at) return 'Currently completed';
  if (relation === 'current' && item.scheduled_start_at)
    return {
      ongoing: 'Ongoing',
      upcoming: 'Upcoming',
      past: 'Past scheduled time',
      unscheduled: 'Unscheduled',
      completed: 'Currently completed',
    }[item.timing_state];
  return relation === 'past' ? 'Still incomplete' : 'Planned';
}

function Row({
  item,
  relation,
  zone,
  open,
}: {
  item: PlanDayItem;
  relation: PlanDateResource['date_relation'];
  zone: string;
  open: () => void;
}) {
  const origin = useRef<View>(null),
    mark = useReturnFocus();
  const label = statusLabel(item, relation);
  const lines: string[] = [];
  if (item.timezone !== zone && item.scheduled_start_at) lines.push(`Times in ${item.timezone}`);
  if (item.completed_at)
    lines.push(`Confirmed ${friendlyCompletion(item.completed_at, item.timezone)}`);
  return (
    <PlanCard
      title={item.title}
      time={
        item.scheduled_start_at
          ? `${friendlyTime(item.scheduled_start_at, item.timezone)}${item.scheduled_end_at ? ` – ${friendlyTime(item.scheduled_end_at, item.timezone)}` : ''}`
          : 'No time scheduled'
      }
      status={label}
      lines={lines}
      kind={item.is_priority ? 'priority' : item.scheduled_start_at ? 'timed' : 'untimed'}
      pressableRef={origin}
      accessibilityLabel={`View ${item.title}, ${label}${item.is_priority ? ', Priority' : ''}`}
      onPress={() => {
        mark(origin);
        open();
      }}
    />
  );
}

const weekdayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: 'UTC' });
const longFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
function stripDays(date: string): DateStripDay[] {
  return [-2, -1, 0, 1, 2].map((offset) => {
    let key = date;
    for (let i = 0; i < Math.abs(offset); i += 1) key = adjacentDate(key, offset < 0 ? -1 : 1);
    const at = new Date(`${key}T12:00:00Z`);
    return {
      key,
      weekday: weekdayFormat.format(at),
      day: dayFormat.format(at),
      accessibilityLabel: `Show ${longFormat.format(at)}`,
    };
  });
}

function SectionHeading({ children }: { children: string }) {
  return (
    <DayText variant="heading" accessibilityRole="header">
      {children}
    </DayText>
  );
}

export function PlanScreen() {
  const { daylight } = useTheme(),
    insets = useSafeAreaInsets(),
    { fontScale } = useWindowDimensions(),
    stacked = fontScale > 1.4,
    chrome = floatingChromeLayout(insets.bottom),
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
    [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const { query, data, items, connectivity, refresh, loadMore } = usePlanDate(date, timezone);
  const open = usePlanAction({ origin: 'plan', selectedDate: date }),
    voice = useVoiceEntryAction('plan', date),
    dateButton = useRef<View>(null),
    addButton = useRef<View>(null),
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
  const completed = items.filter((i) => i.section === 'completed'),
    isExpanded =
      expanded[date] ?? Boolean(data && data.summary.total > 0 && data.summary.remaining === 0);
  const supportId = failure?.requestId ? `Support ID: ${failure.requestId}` : undefined;
  const awayFromToday = Boolean(date && timezone && date !== localDate(new Date(), timezone));
  const goToday = () => {
    const zone = resolveTimeZone();
    setTimezone(zone);
    if (zone) setDate(localDate(new Date(), zone));
  };
  const section = (label: string, bucket: PlanDayItem['section']) => {
    const values = items.filter((i) => i.section === bucket);
    return (
      <View style={{ gap: 10 }}>
        <SectionHeading>{label}</SectionHeading>
        {values.length ? (
          values.map((item) => (
            <Row
              key={item.id}
              item={item}
              relation={data!.date_relation}
              zone={timezone!}
              open={() => open('plan_item.view', item.id)}
            />
          ))
        ) : (
          <DayText color="textSecondary">
            {query.hasNextPage
              ? 'No items from this section loaded yet.'
              : 'No items in this section.'}
          </DayText>
        )}
      </View>
    );
  };
  const empty = Boolean(data && data.summary.total === 0);
  const card = {
    gap: 6,
    padding: 16,
    borderRadius: daylight.radii.card,
    borderWidth: 1,
    borderColor: daylight.colors.border,
    backgroundColor: daylight.colors.surface,
  } as const;
  return (
    <DayScreen
      testID="plan-screen"
      headerOrnament
      floatingActions={Boolean(data)}
      refreshControl={
        <RefreshControl
          refreshing={query.isFetching && !query.isPending && !query.isFetchingNextPage}
          onRefresh={() => void refresh()}
          tintColor={daylight.colors.accent}
        />
      }
      overlay={
        data ? (
          <FloatingActions
            bottom={chrome.actionsBottom}
            showVoice={voice.available}
            onVoice={voice.open}
            addButtonRef={addButton}
            onAdd={() => {
              mark(addButton);
              open('plan_item.create');
            }}
            addLabel="Add plan item"
          />
        ) : undefined
      }
    >
<<<<<<< HEAD
      <ShellHeader
        title="Plan"
        hideTitle
        titleAccessory={
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
            <View
              style={{
                minHeight: 40,
                flexDirection: 'row',
                alignItems: 'center',
                borderRadius: daylight.radii.chip,
                borderWidth: 1,
                borderColor: daylight.colors.border,
                backgroundColor: daylight.colors.surface,
                opacity: !timezone ? 0.5 : 1,
=======
      <ShellHeader title="Plan" />
      <View style={{ gap: 12 }}>
        <View
          style={{
            flexDirection: stacked ? 'column' : 'row',
            alignItems: stacked ? 'stretch' : 'center',
            gap: 10,
          }}
        >
          <View style={{ flex: stacked ? 0 : 1 }}>
            <Button
              pressableRef={dateButton}
              label={
                date
                  ? new Intl.DateTimeFormat(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone: 'UTC',
                    }).format(new Date(`${date}T12:00:00Z`))
                  : 'Choose date'
              }
              accessibilityLabel={`Choose Plan date, ${date}`}
              leadingIcon="clock"
              variant="secondary"
              onPress={() => {
                mark(dateButton);
                setPicker(true);
>>>>>>> origin/develop
              }}
            >
              <DayPressable
                accessibilityRole="button"
                accessibilityLabel="Previous day"
                disabled={!timezone || !date || date === '0001-01-01'}
                hitSlop={{ top: 2, bottom: 2, left: 4 }}
                onPress={() => date && date !== '0001-01-01' && setDate(adjacentDate(date, -1))}
                style={{ width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="back" size={18} color="textSecondary" />
              </DayPressable>
              <DayPressable
                ref={dateButton}
                accessibilityRole="button"
                accessibilityLabel={`Choose Plan date, ${date}`}
                disabled={!timezone}
                hitSlop={{ top: 2, bottom: 2 }}
                onPress={() => {
                  mark(dateButton);
                  setPicker(true);
                }}
                style={({ pressed }) => ({
                  minHeight: 40,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 6,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Icon name="cal" size={16} />
                <DayText variant="label">
                  {date
                    ? new Intl.DateTimeFormat(undefined, {
                        month: 'short',
                        day: 'numeric',
                        timeZone: 'UTC',
                      }).format(new Date(`${date}T12:00:00Z`))
                    : 'Choose date'}
                </DayText>
              </DayPressable>
              <DayPressable
                accessibilityRole="button"
                accessibilityLabel="Next day"
                disabled={!timezone || !date || date === '9999-12-31'}
                hitSlop={{ top: 2, bottom: 2, right: 4 }}
                onPress={() => date && date !== '9999-12-31' && setDate(adjacentDate(date, 1))}
                style={{ width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="chev" size={18} color="textSecondary" />
              </DayPressable>
            </View>
            {awayFromToday ? (
              <DayPressable
                accessibilityRole="button"
                accessibilityLabel="Today"
                onPress={goToday}
                style={({ pressed }) => ({
                  minHeight: 44,
                  paddingHorizontal: 8,
                  justifyContent: 'center',
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <DayText variant="label" color="accentStrong">
                  Today
                </DayText>
              </DayPressable>
            ) : null}
          </View>
<<<<<<< HEAD
        }
      />
      <View style={{ gap: 12 }}>
=======
          <View style={{ alignSelf: stacked ? 'flex-start' : 'auto' }}>
            <Chip label="Today" onPress={goToday} />
          </View>
        </View>
>>>>>>> origin/develop
        {date ? (
          <DateStrip
            days={stripDays(date)}
            selectedKey={date}
            onSelect={setDate}
            onPrevious={() => date !== '0001-01-01' && setDate(adjacentDate(date, -1))}
            onNext={() => date !== '9999-12-31' && setDate(adjacentDate(date, 1))}
            previousLabel="Previous calendar day"
            nextLabel="Next calendar day"
          />
        ) : null}
      </View>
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
      {data && (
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
          <CoachCard
            label="Plan Insight"
            headline={data.insight.recommendation}
            reason={data.insight.reason}
            {...(data.insight.state !== 'unavailable' &&
            data.insight.state !== 'error' &&
            data.insight.action
              ? {
                  actionLabel:
                    data.insight.action === 'plan_item.create'
                      ? 'Add an item to this day'
                      : 'View recommended item',
                  onAction: () => {
                    mark(addButton);
                    open(data.insight.action!, data.insight.plan_item_id);
                  },
                }
              : {})}
          />
          <View style={card}>
            <SectionHeading>Daily Summary</SectionHeading>
            <DayText variant="caption" color="textTertiary">
              {data.date_relation === 'past'
                ? 'Items currently assigned to this date'
                : 'All items assigned to this date'}
            </DayText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
              <DayText>{data.summary.completed} currently completed</DayText>
              <DayText>{data.summary.remaining} remaining</DayText>
              <DayText variant="heading">
                {data.summary.completion_percentage === null
                  ? 'No items yet'
                  : `${data.summary.completion_percentage}%`}
              </DayText>
            </View>
          </View>
          {empty && (
            <EmptyState
              title="No items assigned to this date"
              body="Add a plan item when you’re ready."
            />
          )}
          {section('Scheduled', 'scheduled_incomplete')}
          {section('Unscheduled', 'unscheduled_incomplete')}
          <View style={{ gap: 10 }}>
            <SectionHeading>Completed</SectionHeading>
            <DayText variant="caption" color="textSecondary">
              {completed.length} loaded · {data.summary.completed} currently completed across this
              date
            </DayText>
            <Transition key={`completed:${isExpanded}`} duration={230}>
              {(isExpanded ? completed : completed.slice(0, 3)).map((item) => (
                <Transition key={`${item.id}:${item.version}`} duration={300}>
                  <Row
                    item={item}
                    relation={data.date_relation}
                    zone={timezone!}
                    open={() => open('plan_item.view', item.id)}
                  />
                </Transition>
              ))}
            </Transition>
            {completed.length > 3 && (
              <Button
                label={
                  isExpanded
                    ? 'Show fewer completed items'
                    : `Show all ${completed.length} loaded completed items`
                }
                variant="text"
                expanded={isExpanded}
                onPress={() => setExpanded((old) => ({ ...old, [date]: !isExpanded }))}
              />
            )}
          </View>
          {query.hasNextPage && (
            <Button
              label={query.isFetchingNextPage ? 'Loading more items…' : 'Load more items'}
              variant="secondary"
              loading={query.isFetchingNextPage}
              disabled={
                query.isFetching ||
                connectivity === 'offline' ||
                Boolean(query.isFetchNextPageError && failure?.kind === 'validation')
              }
              onPress={() => void loadMore()}
            />
          )}
          <DayText variant="caption" color="textTertiary">
            {items.length} loaded of {data.summary.total} assigned items. Changes between pages can
            change this list.
          </DayText>
        </Transition>
      )}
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
    </DayScreen>
  );
}
