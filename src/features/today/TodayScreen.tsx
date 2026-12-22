import { useRef, useState } from 'react';
import { AccessibilityInfo, RefreshControl, StyleSheet, View, findNodeHandle } from 'react-native';
import {
  Banner,
  CoachCard,
  DaySummary,
  DayPressable,
  DayText,
  EmptyState,
  FloatingActions,
  GlassCard,
  Icon,
  Skeleton,
  SkeletonGroup,
  StateCard,
  floatingChromeLayout,
} from '@/design-system/daylight';
import { DayScreen } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { Settle } from './motion';
import { TodayRow } from './TodayRow';
import { hideSection, smartStack, winsFold } from './smartStack';
import { useReturnFocus } from './useReturnFocus';
import type { SectionState, TodayResource } from './types';
const statusCopy: Record<TodayResource['daily_status']['code'], string> = {
  getting_started: 'Your daily plan starts here',
  complete: 'Your plan is complete',
  needs_attention: 'Scheduled items need attention',
  on_track: 'Your plan is moving forward',
};
function SectionMessage({ state, empty }: { state: SectionState; empty: string }) {
  return state === 'available' ? null : (
    <DayText variant="body" color="textSecondary" accessibilityLiveRegion="polite">
      {state === 'empty' ? empty : sectionCopy[state]}
    </DayText>
  );
}
// Section labels: small capitals, wide spacing (Layered Glass). The words are unchanged.
const labelStyle = { fontSize: 12, letterSpacing: 1.92, textTransform: 'uppercase' as const };
function Heading({ children }: { children: string }) {
  return (
    <DayText variant="overline" color="textSecondary" accessibilityRole="header" style={labelStyle}>
      {children}
    </DayText>
  );
}
const listCard = { padding: 6 };
// The centre orb rises above the tab bar and the glass cards cast shadows: clear both.
const FLOATING_CLEARANCE = 32;
export function TodayScreen() {
  const theme = useTheme(),
    { daylight } = theme,
    open = usePlanAction(),
    openPlanTab = useShellDestination(),
    insets = useSafeAreaInsets(),
    chrome = floatingChromeLayout(insets.bottom),
    voice = useVoiceEntryAction('today');
  const { query, confirmedData, timezone, connectivity, refresh } = useToday();
  const [winsOpen, setWinsOpen] = useState(false);
  const [breakdown, setBreakdown] = useState(false),
    scoreButton = useRef<View>(null),
    heroButton = useRef<View>(null),
    addButton = useRef<View>(null),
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
  const stack = data ? smartStack(data) : undefined;
  const hero = data ? recommendationCopy[data.next_best_action.code] : undefined;
  // An empty day: the recommendation is to create the first item and nothing is planned.
  const emptyDay = Boolean(
    data &&
    data.next_best_action.action === 'plan_item.create' &&
    data.up_next.items.length === 0 &&
    data.top_priorities.items.length === 0 &&
    data.wins.items.length === 0,
  );
  // The backend says how many upcoming items did not fit; hidden while loading, failed or offline.
  const hiddenUpNext = !stale && !query.isFetching ? (data?.up_next.hidden_count ?? 0) : 0;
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
    <DayScreen
      headerOrnament
      testID="today-screen"
      floatingActions={Boolean(data && canCreate)}
      contentContainerStyle={{
        paddingBottom: chrome.contentBottomWithActions + FLOATING_CLEARANCE,
      }}
      refreshControl={
        <RefreshControl
          refreshing={query.isFetching && !query.isPending}
          onRefresh={() => void refresh()}
          tintColor={daylight.colors.accent}
        />
      }
      overlay={
        data && canCreate ? (
          <FloatingActions
            bottom={chrome.actionsBottom}
            showVoice={voice.available && !emptyDay}
            onVoice={voice.open}
            addButtonRef={addButton}
            onAdd={() => {
              markOrigin(addButton);
              open('plan_item.create');
            }}
          />
        ) : null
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
          <Settle delay={40}>
            {emptyDay ? (
              <EmptyState
                glass
                eyebrow="NEXT BEST ACTION"
                title={hero?.title ?? ''}
                body={hero?.reason ?? ''}
                footnote={`Based on ${data.next_best_action.evidence.eligible} eligible items; ${data.next_best_action.evidence.remaining} remaining.`}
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
                headline={hero?.title ?? ''}
                reason={hero?.reason ?? ''}
                evidenceLine={`Based on ${data.next_best_action.evidence.eligible} eligible items; ${data.next_best_action.evidence.remaining} remaining.`}
                {...(permitted(data.next_best_action.action)
                  ? {
                      actionLabel:
                        data.next_best_action.action === 'plan_item.create'
                          ? 'Create a plan item'
                          : 'View plan item',
                      onAction: () => {
                        markOrigin(heroButton);
                        open(data.next_best_action.action, data.next_best_action.plan_item_id);
                      },
                    }
                  : {})}
                actionButtonRef={heroButton}
              />
            )}
          </Settle>
          <Settle delay={80}>
            <DaySummary
              glass
              pressableRef={scoreButton}
              scorePercent={data.score.percentage}
              scoreLabel="TODAY’S SCORE"
              nowMinutes={minutesInZone(new Date(), data.timezone)}
              items={dayArcItems(data)}
              winText={`${data.score.numerator} of ${data.score.denominator} plan items completed`}
              winTone={data.score.numerator > 0 ? 'success' : 'neutral'}
              footerLinkText="View breakdown →"
              animateDraw={false}
              onPress={() => setBreakdown(true)}
            />
          </Settle>
          <Settle delay={120}>
            <View style={{ gap: 4 }}>
              <DayText
                variant="overline"
                color="textSecondary"
                accessibilityRole="header"
                style={labelStyle}
              >
                DAILY STATUS
              </DayText>
              <SectionMessage state={data.daily_status.state} empty="No daily status yet." />
              {data.daily_status.state === 'available' && (
                <>
                  <DayText variant="heading">{statusCopy[data.daily_status.code]}</DayText>
                  <DayText variant="body" color="textSecondary">
                    {data.daily_status.completed} completed · {data.daily_status.remaining}{' '}
                    remaining
                    {data.daily_status.overdue > 0
                      ? ` · ${data.daily_status.overdue} past scheduled start`
                      : ''}
                  </DayText>
                </>
              )}
            </View>
          </Settle>
          {!hideSection(data.up_next.state, data.up_next.items.length) && (
            <Settle delay={160}>
              <View style={{ gap: 6 }}>
                <Heading>Up Next</Heading>
                <SectionMessage state={data.up_next.state} empty="Nothing scheduled next" />
                {data.up_next.items.length > 0 && (
                  <GlassCard style={listCard}>
                    {data.up_next.items.map((entry, index) => (
                      <TodayRow
                        glass
                        key={entry.item.plan_item_id}
                        item={entry.item}
                        label={entry.label}
                        priority={stack!.priorityIds.has(entry.item.plan_item_id)}
                        starred={stack!.priorityIds.has(entry.item.plan_item_id)}
                        referenceDate={data.local_date}
                        markOrigin={markOrigin}
                        canOpen={permitted(entry.item.action)}
                        canComplete={permitted('plan_item.complete')}
                        onOpen={openFor(entry.item.action, entry.item.plan_item_id)}
                        divider={index < data.up_next.items.length - 1}
                      />
                    ))}
                    {hiddenUpNext > 0 && (
                      <DayPressable
                        accessibilityRole="button"
                        accessibilityLabel={moreInPlanCopy(hiddenUpNext).accessibilityLabel}
                        onPress={() =>
                          openPlanTab({
                            pathname: routes.app.plan,
                            params: { selectedDate: data.local_date, jump: String(Date.now()) },
                          })
                        }
                        style={({ pressed }) => ({
                          minHeight: 44,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: daylight.layered.divider,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <DayText variant="label" color="textSecondary" style={{ flexShrink: 1 }}>
                          {moreInPlanCopy(hiddenUpNext).text}
                        </DayText>
                        <Icon name="chev" size={16} color="textSecondary" />
                      </DayPressable>
                    )}
                  </GlassCard>
                )}
              </View>
            </Settle>
          )}
          {!hideSection(data.top_priorities.state, stack!.priorities.length) && (
            <Settle delay={200}>
              <View style={{ gap: 6 }}>
                <Heading>Top Priorities</Heading>
                <SectionMessage
                  state={data.top_priorities.state}
                  empty="No active priorities for this day."
                />
                {stack!.priorities.length > 0 && (
                  <GlassCard style={listCard}>
                    {stack!.priorities.map((item, index) => (
                      <TodayRow
                        glass
                        key={item.plan_item_id}
                        item={item}
                        priority={!item.completed_at}
                        referenceDate={data.local_date}
                        markOrigin={markOrigin}
                        canOpen={permitted(item.action)}
                        canComplete={permitted('plan_item.complete')}
                        onOpen={openFor(item.action, item.plan_item_id)}
                        divider={index < stack!.priorities.length - 1}
                      />
                    ))}
                  </GlassCard>
                )}
              </View>
            </Settle>
          )}
          {!hideSection(data.wins.state, data.wins.items.length) && (
            <Settle delay={240}>
              <View style={{ gap: 6 }}>
                <Heading>Today’s Wins</Heading>
                <SectionMessage
                  state={data.wins.state}
                  empty="Confirmed completions will appear here."
                />
                {data.wins.items.length > 0 && (
                  <GlassCard variant="success" style={listCard}>
                    {winsFold(data.wins.items.length) && (
                      <DayPressable
                        accessibilityRole="button"
                        accessibilityLabel={`${data.wins.items.length} completed`}
                        accessibilityState={{ expanded: winsOpen }}
                        onPress={() => setWinsOpen((open) => !open)}
                        style={({ pressed }) => ({
                          minHeight: 44,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <DayText variant="label">{data.wins.items.length} completed</DayText>
                        <Icon
                          name={winsOpen ? 'chevDown' : 'chev'}
                          size={16}
                          color="textSecondary"
                        />
                      </DayPressable>
                    )}
                    {(!winsFold(data.wins.items.length) || winsOpen) &&
                      data.wins.items.map((item, index) => (
                        <TodayRow
                          glass
                          key={item.plan_item_id}
                          item={item}
                          referenceDate={data.local_date}
                          markOrigin={markOrigin}
                          canOpen={permitted(item.action)}
                          canComplete={false}
                          onOpen={openFor(item.action, item.plan_item_id)}
                          divider={index < data.wins.items.length - 1}
                        />
                      ))}
                  </GlassCard>
                )}
              </View>
            </Settle>
          )}
          <Settle delay={280}>
            <GlassCard style={{ gap: 8, padding: 18 }}>
              <DayText variant="label" accessibilityRole="header">
                Today’s Progress
              </DayText>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <Icon name="target" size={20} color="textTertiary" />
                <View style={{ flex: 1, gap: 4 }}>
                  <DayText variant="body" color="textSecondary">
                    No measurable progress yet
                  </DayText>
                  <DayText variant="caption" color="textTertiary">
                    Configured goals are targets, not recorded progress.
                  </DayText>
                </View>
              </View>
            </GlassCard>
          </Settle>
          <ScoreBreakdown
            visible={breakdown}
            score={data.score}
            onClose={() => setBreakdown(false)}
            onReturnFocus={() => {
              const node = findNodeHandle(scoreButton.current);
              if (node) AccessibilityInfo.setAccessibilityFocus(node);
            }}
          />
        </>
      )}
    </DayScreen>
  );
}
