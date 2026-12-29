import type { PlanContext } from '@/features/plan/calendar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Banner,
  Button,
  CompletionCircle,
  DayText,
  GlassCard,
  Icon,
  RoundButton,
  Skeleton,
  SkeletonGroup,
  StateCard,
  useConfirm,
  daylightHaptics,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { useTheme } from '@/design-system/theme';
import { usePlanItem } from './usePlanItem';
import { usePlanMutations } from './usePlanMutations';
import { usePlanAction } from './usePlanAction';
import { PlanItemPage, FailureNotice } from './PlanItemPage';
import { mapPlanningFailure } from './failure';
import { friendlyDate, friendlyCompletion, friendlyZone, timeRange } from './presentation';
import { routes, useSafeNavigation } from '@/navigation';
import { useFocus } from '@/features/focus/FocusProvider';
import { isOn } from '@/features/focus/components/FocusRows';
import { useFocusView } from '@/features/focus/data/useFocusView';
import { focusRoutes } from '@/features/focus/routes';
import { Row, RowCard, Tile, type Tone } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { useAfterSheet } from '@/features/workout/components/useAfterSheet';
import { DoItLaterSheet, MovedToast, type MovedTask } from './DoItLater';
import { sayAfterwards } from './afterwards';
import { useBoardActions } from './board/data/useBoardActions';
import { resolveTimeZone, localDate } from './time';
import { Settle } from './motion';
import { useReturnFocus } from './useReturnFocus';
export function validPlanId(value: unknown): string | undefined {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value
    : undefined;
}
export function PlanItemDetailScreen({
  id: input,
  context,
}: {
  id?: string | string[];
  context?: PlanContext;
}) {
  const id = validPlanId(input),
    // While it is being deleted nothing is read again: the page still shows what is going.
    [deleting, setDeleting] = useState(false),
    query = usePlanItem(deleting ? undefined : id),
    mutations = usePlanMutations(id),
    open = usePlanAction(context),
    { daylight } = useTheme(),
    connectivity = useAuthenticationConnectivity();
  const last = useRef(query.data);
  if (query.data) last.current = query.data;
  const item = deleting ? last.current : query.data,
    editButton = useRef<View>(null),
    markOrigin = useReturnFocus(),
    [zoneVisible, setZoneVisible] = useState(false);
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { ask, dialog } = useConfirm();
  const actions = useBoardActions(
    undefined,
    resolveTimeZone() ?? 'unresolved',
    connectivity === 'offline',
  );
  const { focus } = useFocus();
  const { off: focusOff } = useFocusView();
  const [moving, setMoving] = useState(false);
  const [moved, setMoved] = useState<MovedTask | null>(null);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  useEffect(() => {
    if (mutations.failure) AccessibilityInfo.announceForAccessibility(mutations.failure.message);
  }, [mutations.failure]);
  const leavePage = () => {
    if (context && !router.canGoBack())
      router.replace({
        pathname: routes.app.plan,
        params: { selectedDate: context.selectedDate },
      });
    else navigation.backOrReplace(routes.app.index);
  };
  const complete = () => {
    const before = item!;
    daylightHaptics.lightImpact();
    void mutations.complete(before.version).then((result) => {
      if (!result || !mounted.current) return;
      AccessibilityInfo.announceForAccessibility('Plan item completion confirmed.');
      daylightHaptics.success();
      sayAfterwards(
        `${before.title} is done`,
        () => void actions.reopen(result, before.is_priority),
      );
      leavePage();
    });
  };
  const askDelete = () => {
    const before = item!;
    ask({
      title: `Delete “${before.title}”?`,
      body: 'It will be removed from your plan.',
      action: 'Delete',
      run: async () => {
        setDeleting(true);
        const result = await actions.remove(before);
        if (result?.ok) return undefined;
        setDeleting(false);
        return result?.message ?? false;
      },
      after: () => {
        sayAfterwards(`${before.title} is deleted`, () => void actions.restore(before));
        leavePage();
      },
    });
  };
  const { colors } = daylight;
  const card = {
    gap: 8,
    padding: 16,
    borderRadius: daylight.radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  } as const;
  const afterSheet = useAfterSheet();
  const isToday = item?.scheduled_for_date === localDate(new Date(), resolveTimeZone() ?? 'UTC');
  const disabled = mutations.reviewRequired || query.isError || connectivity === 'offline';
  return (
    <PlanItemPage
      context={context}
      title="Task"
      busy={mutations.busy}
      overlay={
        <>
          <MovedToast moved={moved} onDone={() => setMoved(null)} />
          {dialog}
        </>
      }
      trailing={
        item && !item.completed_at ? (
          <RoundButton
            pressableRef={editButton}
            icon="edit"
            accessibilityLabel="Edit"
            disabled={mutations.busy || disabled}
            onPress={() => {
              markOrigin(editButton);
              open('plan_item.update', item.id);
            }}
          />
        ) : undefined
      }
      footer={
        item && !item.completed_at ? (
          <Button
            label="Done"
            accessibilityLabel="Mark as done"
            leadingIcon="check"
            loading={mutations.busy}
            disabled={disabled}
            onPress={complete}
          />
        ) : undefined
      }
    >
      {!id && (
        <StateCard
          tone="notice"
          title="Item unavailable"
          body="Open a supported plan item from Today."
        />
      )}
      {id && query.isPending && !deleting && (
        <SkeletonGroup accessibilityLabel="Loading plan item" style={{ gap: 12 }}>
          <Skeleton height={28} width="70%" radius="chip" />
          <Skeleton height={120} radius="card" />
        </SkeletonGroup>
      )}
      {query.error && <FailureNotice failure={mapPlanningFailure(query.error)} />}
      {id && query.error && (
        <Button label="Reload plan item" variant="secondary" onPress={() => void query.refetch()} />
      )}
      {connectivity === 'offline' && (
        <Banner
          variant="offline"
          alert
          message="You’re offline. Confirmed information may be out of date; changes won’t send automatically."
        />
      )}
      {item && (
        <>
          <GlassCard
            radius={26}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 14,
              paddingLeft: 8,
              paddingRight: 18,
            }}
          >
            <CompletionCircle
              done={Boolean(item.completed_at)}
              priority={item.is_priority}
              pending={mutations.busy}
              onToggle={item.completed_at || disabled ? undefined : complete}
              accessibilityLabel={
                item.completed_at ? `${item.title}, completed` : `Complete ${item.title}`
              }
            />
            <DayText
              variant="title"
              accessibilityRole="header"
              style={{ flex: 1, fontSize: 23, lineHeight: 29 }}
            >
              {item.title}
            </DayText>
          </GlassCard>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!item.completed_at && isToday && !focusOff && !isOn(focus) ? (
              <Quick
                icon="target"
                label="Focus"
                spoken={`Focus on ${item.title}`}
                onPress={() =>
                  router.navigate({ pathname: focusRoutes.timer, params: { item: item.id } })
                }
              />
            ) : null}
            {!item.completed_at ? (
              <Quick
                icon="move"
                tone="dusk"
                label="Move"
                spoken={`Move ${item.title}`}
                disabled={mutations.busy || disabled}
                onPress={() => setMoving(true)}
              />
            ) : null}
            <Quick
              icon="trash"
              tone="danger"
              label="Delete"
              spoken={`Delete ${item.title}`}
              disabled={mutations.busy || disabled}
              onPress={askDelete}
            />
          </View>
          <RowCard>
            <Row
              icon="cal"
              tone="quiet"
              title={friendlyDate(item.scheduled_for_date, item.timezone)}
              line="Date"
            />
            <Row
              icon="clock"
              tone="quiet"
              title={
                item.scheduled_start_at
                  ? timeRange(item.scheduled_start_at, item.scheduled_end_at, item.timezone)
                  : 'No time scheduled'
              }
              line="Time"
              last={Boolean(item.completed_at)}
            />
            {item.completed_at ? null : (
              <Row
                icon="star"
                tone={item.is_priority ? 'accent' : 'quiet'}
                title="Priority"
                line={item.is_priority ? 'It has a star' : 'Tap to give it a star'}
                role="checkbox"
                selected={item.is_priority}
                disabled={mutations.busy || disabled}
                trailing={
                  <Icon
                    name="star"
                    size={22}
                    color={item.is_priority ? 'accent' : 'textTertiary'}
                    filled={item.is_priority}
                  />
                }
                last
                onPress={() =>
                  void mutations.update({
                    expected_version: item.version,
                    is_priority: !item.is_priority,
                  })
                }
              />
            )}
          </RowCard>
          <View>
            {item.scheduled_end_at &&
              item.scheduled_start_at &&
              localDate(new Date(item.scheduled_end_at), item.timezone) !==
                localDate(new Date(item.scheduled_start_at), item.timezone) && (
                <DayText variant="caption" color="textSecondary">
                  Ends {friendlyCompletion(item.scheduled_end_at, item.timezone)}
                </DayText>
              )}
            {item.timezone !== resolveTimeZone() && (
              <>
                <Button
                  label="Time zone details"
                  variant="text"
                  expanded={zoneVisible}
                  onPress={() => setZoneVisible((value) => !value)}
                />
                {zoneVisible && (
                  <DayText color="textSecondary">
                    {friendlyZone(item.timezone)} · {item.timezone}
                  </DayText>
                )}
              </>
            )}
          </View>
          {item.completed_at && (
            <Settle key={`completed:${item.id}`} completion>
              <View style={{ ...card, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.successSoft,
                  }}
                >
                  <Icon name="check" size={22} color="success" />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <DayText variant="heading">Completed</DayText>
                  <DayText>{friendlyCompletion(item.completed_at, item.timezone)}</DayText>
                  <DayText variant="caption" color="textTertiary">
                    This completion is confirmed.
                  </DayText>
                </View>
              </View>
            </Settle>
          )}
          <DoItLaterSheet
            id={item.id}
            title={item.title}
            visible={moving}
            onClose={() => setMoving(false)}
            onMoved={setMoved}
            onEdit={() => afterSheet(() => open('plan_item.update', item.id))}
          />
          <FailureNotice failure={mutations.failure} />
          {mutations.reviewRequired && (
            <View style={card}>
              <DayText accessibilityRole="alert" variant="label">
                Review the current item above. No local completion was assumed.
              </DayText>
              {!mutations.reviewReady && (
                <Button
                  label="Load latest item for review"
                  onPress={() =>
                    void query.refetch().then((result) => {
                      if (result.data && !result.isError) mutations.confirmReview();
                    })
                  }
                />
              )}
              <Button
                label="I reviewed the latest item"
                variant="secondary"
                disabled={!mutations.reviewReady || query.isError}
                onPress={mutations.acknowledgeReview}
              />
            </View>
          )}
        </>
      )}
    </PlanItemPage>
  );
}

/** One of the things you can do with a task: a picture and a word. */
function Quick({
  icon,
  tone,
  label,
  spoken,
  disabled = false,
  onPress,
}: {
  icon: DaylightIconName;
  tone?: Tone;
  label: string;
  spoken: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={{ flex: 1 }}>
      <GlassCard radius={22}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={spoken}
          disabled={disabled}
          onPress={onPress}
          radius={22}
          style={{
            minHeight: 98,
            padding: 10,
            gap: 8,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: disabled ? 0.55 : 1,
          }}
        >
          <Tile icon={icon} tone={tone} />
          <DayText variant="label" style={{ textAlign: 'center' }}>
            {label}
          </DayText>
        </Touch>
      </GlassCard>
    </View>
  );
}
