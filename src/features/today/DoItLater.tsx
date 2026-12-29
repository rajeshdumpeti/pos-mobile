import { AccessibilityInfo, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  BottomSheet,
  DayPressable,
  DayText,
  Icon,
  Skeleton,
  Toast,
  floatingChromeLayout,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { FailureNotice } from './PlanItemPage';
import { laterChoices, type LaterChoice } from './laterChoices';
import { friendlyTime } from './presentation';
import { timestampInZone } from './time';
import { usePlanItem } from './usePlanItem';
import { usePlanMutations } from './usePlanMutations';
import type { PlanItem } from './types';

const icons: Record<LaterChoice['key'] | 'pick', DaylightIconName> = {
  hour: 'clock',
  evening: 'moon',
  tomorrow: 'sunrise',
  pick: 'cal',
};

/** What Undo restores: the date and times the task had before it was moved. */
export type MovedTask = {
  id: string;
  message: string;
  before: {
    scheduled_for_date: string;
    timezone: string;
    scheduled_start_at: string | null;
    scheduled_end_at: string | null;
  };
  /** The version the move produced; Undo saves against it. */
  version: number;
};

const movedMessage = (choice: LaterChoice, item: PlanItem, start: string | null) =>
  start
    ? `Moved to ${choice.key === 'tomorrow' ? 'tomorrow, ' : ''}${friendlyTime(start, item.timezone)}`
    : 'Moved to tomorrow';

/**
 * "Do it later" for the task in Today's Next Best Action: In 1 hour, This evening, Tomorrow, or
 * Pick a time (Edit item). A move saves with the existing update call and expected_version, then
 * `onMoved` offers Undo. A time that does not exist or happens twice opens Edit item instead.
 */
export function DoItLaterSheet({
  id,
  title,
  visible,
  onClose,
  onMoved,
  onEdit,
}: {
  id: string;
  title: string;
  visible: boolean;
  onClose: () => void;
  onMoved: (moved: MovedTask) => void;
  /** Open Edit item for this task (Pick a time, or a clock-change time). */
  onEdit: () => void;
}) {
  const { daylight } = useTheme();
  const connectivity = useAuthenticationConnectivity();
  const query = usePlanItem(visible ? id : undefined);
  const mutations = usePlanMutations(id);
  const item = query.data;
  const unavailable = !item || Boolean(item.completed_at);
  const blocked =
    mutations.busy || mutations.reviewRequired || connectivity === 'offline' || unavailable;
  const choices = item && !item.completed_at ? laterChoices(item, new Date()) : [];

  const choose = async (choice: LaterChoice) => {
    if (!item || blocked) return;
    if (!choice.change) {
      onClose();
      onEdit();
      return;
    }
    const { date, start, end } = choice.change;
    const saved = await mutations.update({
      expected_version: item.version,
      scheduled_for_date: date,
      timezone: item.timezone,
      scheduled_start_at: start,
      scheduled_end_at: end,
    });
    if (!saved) return;
    onClose();
    onMoved({
      id,
      message: movedMessage(choice, item, start),
      before: {
        scheduled_for_date: item.scheduled_for_date,
        timezone: item.timezone,
        scheduled_start_at: item.scheduled_start_at,
        scheduled_end_at: item.scheduled_end_at,
      },
      version: saved.version,
    });
  };

  const row = (
    key: LaterChoice['key'] | 'pick',
    label: string,
    time: string,
    onPress: () => void,
    last: boolean,
  ) => (
    <DayPressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={time ? `${label}, ${time}` : label}
      accessibilityState={{ disabled: blocked }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 62,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: daylight.layered.divider,
        opacity: blocked ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: daylight.colors.accentSoft,
        }}
      >
        <Icon name={icons[key]} size={22} color="accentStrong" />
      </View>
      <DayText variant="label" style={{ flex: 1, fontSize: 17, lineHeight: 22 }}>
        {label}
      </DayText>
      {time ? (
        <DayText variant="label" color="textSecondary" style={{ fontSize: 16 }}>
          {time}
        </DayText>
      ) : null}
    </DayPressable>
  );

  return (
    <BottomSheet
      visible={visible}
      accessibilityLabel="Do it later"
      onRequestClose={onClose}
      dismissOnBackdrop
    >
      <View style={{ gap: 4, paddingBottom: 8 }}>
        <DayText
          variant="heading"
          accessibilityRole="header"
          style={{ fontSize: 26, lineHeight: 32 }}
        >
          Do it later
        </DayText>
        <DayText variant="body" color="textSecondary" numberOfLines={2}>
          {title}
        </DayText>
      </View>
      {connectivity === 'offline' ? (
        <Banner variant="offline" message="Offline · connect to move this task" />
      ) : null}
      <FailureNotice failure={mutations.failure} />
      {mutations.reviewRequired ? (
        <Banner
          variant="notice"
          message="This task changed. Open it to review the latest version."
          actionLabel="Open Edit item"
          onAction={() => {
            onClose();
            onEdit();
          }}
        />
      ) : null}
      {query.isPending ? (
        <Skeleton height={62} radius="field" />
      ) : item?.completed_at ? (
        <DayText color="textSecondary">This task is complete.</DayText>
      ) : query.error ? (
        <DayText color="textSecondary">This task could not be loaded.</DayText>
      ) : (
        <View>
          {choices.map((choice) =>
            row(choice.key, choice.label, choice.display, () => void choose(choice), false),
          )}
          {row(
            'pick',
            'Pick a time',
            '',
            () => {
              onClose();
              onEdit();
            },
            true,
          )}
        </View>
      )}
    </BottomSheet>
  );
}

/** "Moved to 2:10 PM" with Undo. Undo saves the old date and times against the new version. */
export function MovedToast({ moved, onDone }: { moved: MovedTask | null; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const chrome = floatingChromeLayout(insets.bottom);
  const mutations = usePlanMutations(moved?.id);
  const undo = async () => {
    if (!moved) return;
    const { before } = moved;
    // The server answers in UTC, but takes a time only with the offset of the task's own timezone.
    const inZone = (value: string | null) =>
      value ? timestampInZone(value, before.timezone) : null;
    const restored = await mutations.update({
      expected_version: moved.version,
      ...before,
      scheduled_start_at: inZone(before.scheduled_start_at),
      scheduled_end_at: inZone(before.scheduled_end_at),
    });
    if (!restored) {
      AccessibilityInfo.announceForAccessibility?.('Couldn’t undo. Open the task to change it.');
    }
    onDone();
  };
  return (
    <Toast
      visible={Boolean(moved)}
      message={moved?.message ?? ''}
      icon="clock"
      actionLabel="Undo"
      onAction={() => void undo()}
      onDismiss={onDone}
      duration={6000}
      bottom={chrome.actionsBottom + 62}
    />
  );
}
