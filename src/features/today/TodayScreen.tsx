import { useRef, useState } from 'react';
import { AccessibilityInfo, RefreshControl, View, findNodeHandle } from 'react-native';
import {
  Banner,
  CoachCard,
  DaySummary,
  DayPressable,
  DayText,
  EmptyState,
  Icon,
  Skeleton,
  SkeletonGroup,
  StateCard,
} from '@/design-system/daylight';
import { TabScreen } from '@/features/app-shell/TabScreen';
import { useTheme } from '@/design-system/theme';
import { ShellHeader } from '@/features/app-shell/ShellHeader';
import { useToday } from './useToday';
import { mapPlanningFailure } from './failure';
import { recommendationCopy, sectionCopy, visibleActions } from './actions';
import { usePlanAction } from './usePlanAction';
import { useShellDestination } from '@/features/app-shell/useShellDestination';
import { routes } from '@/navigation';
import { useVoiceEntryAction } from '@/features/voice/VoiceEntryButton';
import { ScoreBreakdown } from './ScoreBreakdown';
import { moreInPlanCopy } from './actions';
import { dayArcItems } from './dayArc';
import { formatInstant, minutesInZone } from './time';
import { Rise } from './motion';
import { TodayRow } from './TodayRow';
import { highlightedRow, restOfToday, restSummary, sectionMessages } from './smartStack';
import { RowBox } from './RowBox';
import { CompletedFooter } from './CompletedFooter';
import { CompletedRows } from './CompletedRows';
import { useReturnFocus } from './useReturnFocus';
import { todayHero } from './reasonLine';
import { DoItLaterSheet, MovedToast, type MovedTask } from './DoItLater';
import { TodayProgramCard } from '@/features/programs/components/ProgramCards';
import { WaterCard } from '@/features/water/components/WaterCard';
import type { SectionState, TodayResource } from './types';
function SectionMessage({ state, empty }: { state: SectionState; empty: string }) {
  return state === 'available' ? null : (
    <DayText variant="body" color="textSecondary" accessibilityLiveRegion="polite">
      {state === 'empty' ? empty : sectionCopy[state]}
    </DayText>
  );
}
export function TodayScreen() {
  const theme = useTheme(),
    { daylight } = theme,
    open = usePlanAction(),
    openPlanTab = useShellDestination(),
    voice = useVoiceEntryAction('today');
  const { query, confirmedData, timezone, connectivity, refresh } = useToday();
  const [winsOpen, setWinsOpen] = useState(false);
  const [laterOpen, setLaterOpen] = useState(false);
  const [moved, setMoved] = useState<MovedTask | null>(null);
  const pendingItem = useRef<string | undefined>(undefined);
  const [breakdown, setBreakdown] = useState(false),
    scoreButton = useRef<View>(null),
    heroButton = useRef<View>(null),
    markOrigin = useReturnFocus(scoreButton);
  const data = query.data ?? confirmedData,
    failed = query.error ? mapPlanningFailure(query.error) : undefined;
  const stale = Boolean(
    data && (failed || connectivity === 'offline' || data.timezone !== timezone),
  );
  const actions = visibleActions(data?.capabilities.actions ?? []);
  const permitted = (action: TodayResource['next_best_action']['action']) =>
    actions.includes(action);
  const canCreate = permitted('plan_item.create');
  const hero = data ? recommendationCopy[data.next_best_action.code] : undefined;
  // The real task name and a plain reason, when the item is in Today's own lists.
  const heroTask = data ? todayHero(data) : undefined;
  // "Later" only for a real, incomplete task the user may edit.
  const canLater = Boolean(heroTask && !heroTask.completed && permitted('plan_item.update'));
  // An empty day: the recommendation is to create the first item and nothing is planned.
  const emptyDay = Boolean(
    data &&
    data.next_best_action.action === 'plan_item.create' &&
    data.up_next.items.length === 0 &&
    data.top_priorities.items.length === 0 &&
    data.wins.items.length === 0,
  );
  // "+N more in Plan" and the completed count come from restOfToday; the more-row is hidden while loading, failed, offline or stale.
  const rest = data ? restOfToday(data, !stale && !query.isFetching) : undefined;
  const messageStates = data ? sectionMessages(data) : [];
  const summary = data ? restSummary(data) : undefined;
  const highlight = rest ? highlightedRow(rest.rows) : -1;
  // The item chosen in the "Your day so far" sheet opens once, after the sheet has closed.
  const openPendingItem = () => {
    const id = pendingItem.current;
    pendingItem.current = undefined;
    if (id) open('plan_item.view', id);
  };
  const openToday = () =>
    openPlanTab({
      pathname: routes.app.plan,
      params: { selectedDate: data!.local_date, jump: String(Date.now()) },
    });
  const create = () => {
    markOrigin(heroButton);
    open(data!.next_best_action.action, data!.next_best_action.plan_item_id);
  };
  const openFor = (action: TodayResource['next_best_action']['action'], id: string) => () => {
    if (permitted(action)) open(action, id);
  };
  const bannerMessage =
    connectivity === 'offline'
      ? 'Offline · showing previously confirmed information'
      : stale
        ? failed
          ? 'Refresh failed · showing previously confirmed information'
          : 'Timezone changed · showing previously confirmed information'
        : 'Refreshing Today…';
  return (
    <TabScreen
      headerOrnament
      testID="today-screen"
      entry="today"
      canAdd={canCreate}
      showVoice={!emptyDay}
      overlay={moved ? <MovedToast moved={moved} onDone={() => setMoved(null)} /> : undefined}
      refreshControl={
        <RefreshControl
          refreshing={query.isFetching && !query.isPending}
          onRefresh={() => void refresh()}
          tintColor={daylight.colors.accent}
        />
      }
    >
      <ShellHeader title="Today" glass />
      {!timezone && (
        <StateCard
          tone="notice"
          title="Timezone unavailable"
          body="POS needs a valid device timezone to load Today."
          actionLabel="Try again"
          onAction={() => void refresh()}
        />
      )}
      {timezone && !data && connectivity === 'offline' && (
        <StateCard
          tone="notice"
          icon="wifi"
          title="You’re offline"
          body="Today hasn’t loaded yet. Connect and try again."
          actionLabel="Try again"
          onAction={() => void refresh()}
        />
      )}
      {timezone && !data && connectivity !== 'offline' && query.isPending && (
        <View style={{ gap: 14 }}>
          <SkeletonGroup accessibilityLabel="Loading Today’s recommendation">
            <Skeleton height={150} radius="coach" />
          </SkeletonGroup>
          <SkeletonGroup accessibilityLabel="Loading Today’s score">
            <Skeleton height={96} radius="summary" />
          </SkeletonGroup>
          <SkeletonGroup accessibilityLabel="Loading Today’s plan" style={{ gap: 12 }}>
            {[0, 1, 2].map((index) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Skeleton circle height={26} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Skeleton height={14} width="60%" radius="chip" />
                  <Skeleton height={11} width="35%" radius="chip" />
                </View>
              </View>
            ))}
          </SkeletonGroup>
        </View>
      )}
      {!data && failed && connectivity !== 'offline' && (
        <StateCard
          title="Today is unavailable"
          body={failed.message}
          actionLabel="Try again"
          onAction={() => void refresh()}
          referenceText={failed.requestId ? `Support ID: ${failed.requestId}` : undefined}
        />
      )}
      {data && (
        <>
          {(stale || query.isFetching) && (
            <View style={{ gap: 6 }}>
              <Banner
                variant={connectivity === 'offline' ? 'offline' : stale ? 'error' : 'notice'}
                alert={stale}
                message={bannerMessage}
                detail={
                  stale
                    ? `Last confirmed ${formatInstant(data.generated_at, data.timezone)}`
                    : undefined
                }
                actionLabel={stale ? 'Retry Today' : undefined}
                onAction={stale ? () => void refresh() : undefined}
              />
              {failed?.requestId && (
                <DayText variant="caption" color="textTertiary">
                  Support ID: {failed.requestId}
                </DayText>
              )}
            </View>
          )}
          <Rise index={0}>
            {emptyDay ? (
              <EmptyState
                glass
                eyebrow="NEXT BEST ACTION"
                title={hero?.title ?? ''}
                body={hero?.reason ?? ''}
                primaryAction={
                  canCreate && voice.available
                    ? {
                        label: 'Say it',
                        accessibilityLabel: 'Add by voice',
                        icon: 'mic',
                        onPress: voice.open,
                      }
                    : canCreate
                      ? {
                          label: 'Type it',
                          accessibilityLabel: 'Create a plan item',
                          buttonRef: heroButton,
                          onPress: create,
                        }
                      : undefined
                }
                secondaryAction={
                  canCreate && voice.available
                    ? {
                        label: 'Type it',
                        accessibilityLabel: 'Create a plan item',
                        buttonRef: heroButton,
                        onPress: create,
                      }
                    : undefined
                }
              />
            ) : (
              <CoachCard
                glass
                {...(data.next_best_action.state === 'insufficient_data'
                  ? { variant: 'learning' as const }
                  : { label: 'NEXT BEST ACTION' })}
                headline={heroTask?.title ?? hero?.title ?? ''}
                reason={heroTask?.reason ?? hero?.reason ?? ''}
                {...(permitted(data.next_best_action.action)
                  ? {
                      actionLabel:
                        data.next_best_action.action === 'plan_item.create'
                          ? 'Create a plan item'
                          : heroTask
                            ? 'Open task'
                            : 'View plan item',
                      onAction: () => {
                        markOrigin(heroButton);
                        open(data.next_best_action.action, data.next_best_action.plan_item_id);
                      },
                    }
                  : {})}
                actionButtonRef={heroButton}
                {...(canLater
                  ? {
                      secondaryActionLabel: 'Later',
                      secondaryActionAccessibilityLabel: 'Do it later',
                      secondaryActionIcon: 'clock' as const,
                      onSecondaryAction: () => setLaterOpen(true),
                    }
                  : {})}
              />
            )}
          </Rise>
          <Rise index={1}>
            <DaySummary
              glass
              pressableRef={scoreButton}
              scorePercent={data.score.percentage}
              scoreLabel="TODAY’S SCORE"
              nowMinutes={minutesInZone(new Date(), data.timezone)}
              items={dayArcItems(data)}
              winText={`${data.score.numerator} of ${data.score.denominator} plan items completed`}
              winTone={data.score.numerator > 0 ? 'success' : 'neutral'}
              footerLinkText="See details →"
              animateDraw={false}
              onPress={() => setBreakdown(true)}
            />
          </Rise>
          <TodayProgramCard />
          {(rest!.rows.length > 0 || rest!.completed > 0 || messageStates.length > 0) && (
            <View style={{ gap: 8 }}>
              <Rise index={2}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <DayText
                      variant="heading"
                      accessibilityRole="header"
                      style={{
                        fontFamily: daylight.type.title.fontFamily,
                        fontSize: 20,
                        lineHeight: 26,
                      }}
                    >
                      Rest of today
                    </DayText>
                    {summary?.kind === 'text' ? (
                      <DayText variant="body" color="textSecondary" style={{ fontSize: 14 }}>
                        {summary.text}
                      </DayText>
                    ) : summary?.kind === 'state' ? (
                      <SectionMessage state={summary.state} empty="No daily status yet." />
                    ) : null}
                  </View>
                  <DayPressable
                    accessibilityRole="button"
                    accessibilityLabel="Open Plan"
                    onPress={openToday}
                    style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
                  >
                    <DayText variant="label" color="accentStrong">
                      Open Plan
                    </DayText>
                  </DayPressable>
                </View>
              </Rise>
              {messageStates.map((state) => (
                <SectionMessage key={state} state={state} empty="" />
              ))}
              {(rest!.rows.length > 0 || rest!.more > 0 || rest!.completed > 0) && (
                <View style={{ gap: 12 }}>
                  {(rest!.rows.length > 0 || rest!.more > 0) && (
                    <Rise index={3}>
                      <RowBox>
                        {rest!.rows.map((row, index) => (
                          <TodayRow
                            key={row.item.plan_item_id}
                            card
                            item={row.item}
                            label={row.label}
                            priority={row.priority}
                            highlight={index === highlight}
                            markOrigin={markOrigin}
                            canOpen={permitted(row.item.action)}
                            canComplete={permitted('plan_item.complete')}
                            onOpen={openFor(row.item.action, row.item.plan_item_id)}
                            divider={false}
                          />
                        ))}
                        {rest!.more > 0 && (
                          <DayPressable
                            accessibilityRole="button"
                            accessibilityLabel={moreInPlanCopy(rest!.more).accessibilityLabel}
                            onPress={openToday}
                            style={({ pressed }) => ({
                              minHeight: 52,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              marginHorizontal: 10,
                              paddingVertical: 8,
                              borderTopWidth: rest!.rows.length > 0 ? 1 : 0,
                              borderTopColor: daylight.layered.divider,
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <DayText
                              variant="label"
                              color="textSecondary"
                              style={{ flexShrink: 1 }}
                            >
                              {moreInPlanCopy(rest!.more).text}
                            </DayText>
                            <Icon name="chev" size={16} color="textSecondary" />
                          </DayPressable>
                        )}
                      </RowBox>
                    </Rise>
                  )}
                  {rest!.completed > 0 && (
                    <Rise index={4}>
                      <CompletedFooter
                        count={rest!.completed}
                        total={data.score.denominator}
                        open={winsOpen}
                        onToggle={() => setWinsOpen((open) => !open)}
                      >
                        <CompletedRows
                          date={data.local_date}
                          timezone={data.timezone}
                          wins={rest!.wins}
                          total={rest!.completed}
                          canOpen={permitted}
                          onOpen={(item) => openFor(item.action, item.plan_item_id)()}
                          onOpenPlan={openToday}
                        />
                      </CompletedFooter>
                    </Rise>
                  )}
                </View>
              )}
            </View>
          )}
          <WaterCard />
          {laterOpen && heroTask && canLater ? (
            <DoItLaterSheet
              id={heroTask.id}
              title={heroTask.title}
              visible
              onClose={() => setLaterOpen(false)}
              onMoved={setMoved}
              onEdit={() => open('plan_item.update', heroTask.id)}
            />
          ) : null}
          <ScoreBreakdown
            visible={breakdown}
            score={data.score}
            localDate={data.local_date}
            timezone={data.timezone}
            canOpen={permitted}
            canComplete={permitted('plan_item.complete')}
            onClose={() => setBreakdown(false)}
            onOpenItem={(id) => {
              // Close the sheet first, then open the item once the sheet has gone.
              pendingItem.current = id;
              setBreakdown(false);
              setTimeout(openPendingItem, 450);
            }}
            onRefreshToday={() => void refresh()}
            onReturnFocus={() => {
              if (pendingItem.current) return openPendingItem();
              const node = findNodeHandle(scoreButton.current);
              if (node) AccessibilityInfo.setAccessibilityFocus(node);
            }}
          />
        </>
      )}
    </TabScreen>
  );
}
