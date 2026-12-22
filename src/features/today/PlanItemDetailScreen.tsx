import type { PlanContext } from '@/features/plan/calendar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View, useWindowDimensions } from 'react-native';
import {
  Banner,
  Button,
  DayPressable,
  DayText,
  Icon,
  Skeleton,
  SkeletonGroup,
  StateCard,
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
import { friendlyDate, friendlyTime, friendlyCompletion, friendlyZone } from './presentation';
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
    query = usePlanItem(id),
    mutations = usePlanMutations(id),
    open = usePlanAction(context),
    { daylight } = useTheme(),
    connectivity = useAuthenticationConnectivity();
  const { fontScale } = useWindowDimensions();
  const item = query.data,
    editButton = useRef<View>(null),
    markOrigin = useReturnFocus(),
    [zoneVisible, setZoneVisible] = useState(false);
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
  const complete = () => {
    daylightHaptics.lightImpact();
    void mutations.complete(item!.version).then((result) => {
      if (result && mounted.current) {
        AccessibilityInfo.announceForAccessibility('Plan item completion confirmed.');
        daylightHaptics.success();
      }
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
  const row = (label: string, value: string, icon: DaylightIconName) => (
    <View key={label} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <Icon name={icon} size={20} color="textSecondary" />
      <View style={{ flex: 1, gap: 2 }}>
        <DayText variant="caption" color="textTertiary">
          {label}
        </DayText>
        <DayText>{value}</DayText>
      </View>
    </View>
  );
  const disabled = mutations.reviewRequired || query.isError || connectivity === 'offline';
  return (
    <PlanItemPage
      context={context}
      title="Item"
      busy={mutations.busy}
      trailing={
        item && !item.completed_at ? (
          <DayPressable
            ref={editButton}
            accessibilityRole="button"
            accessibilityLabel="Edit"
            accessibilityState={{ disabled: mutations.busy || disabled }}
            disabled={mutations.busy || disabled}
            onPress={() => {
              markOrigin(editButton);
              open('plan_item.update', item.id);
            }}
            style={({ pressed }) => ({
              minHeight: 44,
              minWidth: 44,
              justifyContent: 'center',
              alignItems: 'flex-end',
              opacity: pressed ? 0.7 : mutations.busy || disabled ? 0.55 : 1,
            })}
          >
            <DayText variant="label" color="accentStrong">
              Edit
            </DayText>
          </DayPressable>
        ) : undefined
      }
      footer={
        item && !item.completed_at ? (
          <Button
            label="Mark as done"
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
      {id && query.isPending && (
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
          <View style={{ gap: 14 }}>
            <DayText variant={fontScale > 1.4 ? 'title' : 'heading'} accessibilityRole="header">
              {item.title}
            </DayText>
            {item.is_priority && !item.completed_at ? (
              <DayText variant="label" color="accentStrong">
                Priority
              </DayText>
            ) : null}
          </View>
          <View style={card}>
            {row('Date', friendlyDate(item.scheduled_for_date, item.timezone), 'cal')}
            <View style={{ height: 1, backgroundColor: colors.border }} />
            {row(
              'Time',
              item.scheduled_start_at
                ? `${friendlyTime(item.scheduled_start_at, item.timezone)}${item.scheduled_end_at ? ` – ${friendlyTime(item.scheduled_end_at, item.timezone)}` : ''}`
                : 'No time scheduled',
              'clock',
            )}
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
