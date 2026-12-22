import { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api';
import {
  Banner,
  Button,
  DayText,
  EmptyState,
  ListRow,
  RoundButton,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ShellModalPanel } from '@/features/app-shell/ShellModalPanel';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useReturnFocus } from '@/features/today/useReturnFocus';
import { destination, inboxFailure } from './state';
import { useInbox } from './useInbox';
import type { InboxFilter, InboxItem } from './contracts';
export function InboxScreen() {
  const navigation = useSafeNavigation();
  return (
    <ShellModalPanel
      title="Notifications"
      onDismiss={() => navigation.dismissOrReplace(routes.app.index)}
    >
      {(close) => <InboxContent close={close} />}
    </ShellModalPanel>
  );
}
export function InboxContent({ close }: { close: () => void }) {
  const [source, setSource] = useState<InboxFilter>('all'),
    [notice, setNotice] = useState<string>();
  const inbox = useInbox(source),
    { daylight } = useTheme(),
    router = useRouter(),
    planning = usePlanning();
  const opening = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const current = () => mounted.current && inbox.context.current();
  const markOrigin = useReturnFocus();
  const open = async (item: InboxItem, origin: Parameters<typeof markOrigin>[0]) => {
    if (opening.current || inbox.busy) return;
    opening.current = true;
    setNotice(undefined);
    try {
      if (!(await inbox.operation(item)) || !current()) return;
      const target = destination(item, inbox.context.zone!);
      if (target.kind === 'unavailable') setNotice('This item is no longer available.');
      else if (target.kind === 'today' || target.kind === 'historicalToday') {
        try {
          const currentToday = await planning.service.today(
            planning.credential(),
            inbox.context.zone!,
          );
          if (!current()) return;
          if (item.navigation.selected_date !== currentToday.local_date) {
            setNotice('Historical Today views are not available for this notification.');
          } else {
            markOrigin(origin);
            router.navigate(routes.app.index);
          }
        } catch (error) {
          if (!current()) return;
          setNotice('We couldn’t open Today. Try again.');
          void planning.recover(error);
        }
      } else {
        try {
          // Revalidate ownership/existence immediately; the existing detail screen revalidates again.
          const latest = await planning.service.get(planning.credential(), target.id);
          if (!current()) return;
          markOrigin(origin);
          router.push({
            pathname: routes.app.planItem,
            params: { id: target.id, selectedDate: latest.scheduled_for_date },
          });
        } catch (error) {
          if (!current()) return;
          setNotice(
            error instanceof ApiError && error.metadata.status === 404
              ? 'This item is no longer available.'
              : 'We couldn’t open this item. Try again.',
          );
          void planning.recover(error);
        }
      }
    } finally {
      opening.current = false;
    }
  };
  const error = inbox.failure ?? inbox.query.error;
  const invalidCursor =
    inbox.query.isFetchNextPageError && error instanceof ApiError && error.metadata.status === 422;
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={{ flex: 1, backgroundColor: daylight.colors.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 14 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={
            inbox.refreshBusy || (inbox.query.isRefetching && !inbox.query.isFetchingNextPage)
          }
          onRefresh={() => void inbox.refresh()}
          tintColor={daylight.colors.accent}
        />
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
        <RoundButton icon="back" accessibilityLabel="Back from Notifications" onPress={close} />
        <DayText
          variant="heading"
          accessibilityRole="header"
          style={{ flex: 1, textAlign: 'center' }}
        >
          Notifications
        </DayText>
        <View style={{ width: 44 }} />
      </View>
      <SegmentedControl
        disabled={inbox.busy}
        selectedKey={source}
        onSelect={(filter) => {
          setSource(filter);
          setNotice(undefined);
        }}
        options={[
          { key: 'all', label: 'All', accessibilityLabel: 'All notifications' },
          { key: 'today', label: 'Today', accessibilityLabel: 'Today notifications' },
          { key: 'plan', label: 'Plan', accessibilityLabel: 'Plan notifications' },
        ]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
          {inbox.unreadCount !== undefined && (
            <DayText variant="caption" color="textSecondary">
              {inbox.unreadCount} unread
              {inbox.query.isError || inbox.connectivity === 'offline'
                ? ' · may be out of date'
                : ''}
            </DayText>
          )}
        </View>
        <Button
          label="Mark all as read"
          accessibilityLabel={`Mark all ${source} notifications as read`}
          variant="text"
          size="compact"
          loading={inbox.busy}
          disabled={
            inbox.busy ||
            inbox.connectivity === 'offline' ||
            inbox.unreadCount === undefined ||
            inbox.unreadCount === 0
          }
          onPress={() => void inbox.operation()}
        />
      </View>
      {inbox.context.timezoneFailed && (
        <>
          <Banner
            variant="notice"
            message="Your notification timezone hasn’t been synchronized. Available history is still shown."
          />
          <Button
            label="Retry timezone synchronization"
            variant="text"
            onPress={inbox.context.sync}
          />
        </>
      )}
      {!inbox.context.zone && (
        <Banner
          variant="notice"
          alert
          message="A device timezone is required to load notifications."
        />
      )}
      {inbox.connectivity === 'offline' && (
        <Banner
          variant="offline"
          alert
          message="You’re offline. Confirmed notifications may be out of date. Retry when connected."
        />
      )}
      {inbox.query.isPending && inbox.query.isFetching && (
        <SkeletonGroup accessibilityLabel="Loading notifications" style={{ gap: 14 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Skeleton height={48} width={48} radius="row" />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton height={14} width="60%" radius="chip" />
                <Skeleton height={12} width="85%" radius="chip" />
              </View>
            </View>
          ))}
        </SkeletonGroup>
      )}
      {error != null && (
        <Banner
          variant="error"
          alert
          message={inboxFailure(error)}
          detail={
            error instanceof ApiError && error.metadata.requestId
              ? `Support ID: ${error.metadata.requestId}`
              : undefined
          }
        />
      )}
      {notice && <Banner variant="notice" message={notice} />}
      {(inbox.query.isError || inbox.cursorLoop) && (
        <Button
          label={
            invalidCursor || inbox.cursorLoop
              ? 'Restart notifications'
              : inbox.query.isFetchNextPageError
                ? 'Retry loading more'
                : 'Try again'
          }
          variant="secondary"
          disabled={inbox.busy || inbox.query.isFetching || inbox.connectivity === 'offline'}
          onPress={() =>
            void (inbox.query.isFetchNextPageError && !invalidCursor && !inbox.cursorLoop
              ? inbox.loadMore()
              : inbox.refresh())
          }
        />
      )}
      {inbox.query.isSuccess && inbox.items.length === 0 && (
        <EmptyState
          title="You’re all caught up"
          body={
            source === 'all'
              ? 'Notifications from Today and Plan will appear here.'
              : `Notifications from ${source === 'today' ? 'Today' : 'Plan'} will appear here.`
          }
        />
      )}
      {(['today', 'earlier'] as const).map((group) => {
        const rows = inbox.items.filter((item) => item.group === group);
        return (
          rows.length > 0 && (
            <View key={group} style={{ gap: 4 }}>
              <DayText
                variant="overline"
                color="textSecondary"
                accessibilityRole="header"
                style={{ textTransform: 'uppercase' }}
              >
                {group === 'today' ? 'Today' : 'Earlier'}
              </DayText>
              {rows.map((item, index) => (
                <InboxRow
                  key={item.notification_id}
                  item={item}
                  zone={inbox.context.zone!}
                  busy={inbox.busy || inbox.connectivity === 'offline'}
                  divider={index < rows.length - 1}
                  onOpen={open}
                />
              ))}
            </View>
          )
        );
      })}
      {inbox.query.hasNextPage && !inbox.query.isFetchNextPageError && (
        <Button
          label="Load more notifications"
          variant="secondary"
          loading={inbox.query.isFetchingNextPage}
          disabled={inbox.busy || inbox.query.isFetching || inbox.connectivity === 'offline'}
          onPress={() => void inbox.loadMore()}
        />
      )}
    </ScrollView>
  );
}
function InboxRow({
  item,
  zone,
  busy,
  divider,
  onOpen,
}: {
  item: InboxItem;
  zone: string;
  busy: boolean;
  divider: boolean;
  onOpen: (
    item: InboxItem,
    origin: Parameters<ReturnType<typeof useReturnFocus>>[0],
  ) => Promise<void>;
}) {
  const origin = useRef<View>(null);
  const target = destination(item, zone);
  const timestamp = new Intl.DateTimeFormat(undefined, {
    timeZone: zone,
    ...(item.group === 'earlier'
      ? ({ month: 'short', day: 'numeric', year: 'numeric' } as const)
      : {}),
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(item.created_at));
  const source = item.source === 'today' ? 'Today' : 'Plan';
  return (
    <View ref={origin} collapsable={false}>
      <ListRow
        title={item.title}
        subtitle={item.message}
        meta={`${source} · ${timestamp}`}
        leadingIcon={
          item.source === 'plan' ? 'cal' : item.category === 'attention' ? 'alert' : 'sun'
        }
        leadingTone={item.source === 'plan' ? 'dusk' : 'accent'}
        unread={!item.is_read}
        trailing={target.kind === 'plan' || target.kind === 'today' ? 'chevron' : 'none'}
        divider={divider}
        disabled={busy}
        accessibilityLabel={`${item.is_read ? 'Read' : 'Unread'}. ${source}. ${item.title}. ${item.message}. ${timestamp}`}
        accessibilityHint={
          target.kind === 'plan' || target.kind === 'today'
            ? 'Marks as read and opens the source.'
            : 'Marks as read and explains source availability.'
        }
        onPress={() => void onOpen(item, origin)}
      />
    </View>
  );
}
