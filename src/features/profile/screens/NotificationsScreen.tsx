import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { isProgramsBuildEnabled } from '@/config/env';
import { NativePicker } from '@/features/today/NativePicker';
import { pickerDate, wallClock, wallTimeCandidates } from '@/features/today/presentation';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { Row, RowCard, SectionTitle } from '@/features/workout/components/parts';
import { clockLabel } from '@/features/workout/data/reminderChoice';
import { routes } from '@/navigation';
import { LockScreen } from '../components/LockScreen';
import { Page, Small, SwitchLine } from '../components/Page';
import { useKinds, type KindState } from '../data/useKinds';
import { useNotificationAccess } from '../data/useNotificationAccess';
import type { KindId } from '../logic/kinds';

/** What may come, and how much of it others can read. */
export function NotificationsScreen() {
  const router = useRouter();
  const access = useNotificationAccess();
  const { ready, on, hideNames, list, turnAll, hide, turn, setTime, otherOption } = useKinds();
  const [last, setLast] = useState<KindId>('tasks');
  const [picking, setPicking] = useState<KindState>();
  if (!ready || !access) return <Page title="Notifications">{null}</Page>;
  const blocked = access === 'blocked';
  const live = on && access === 'allowed';
  // Tasks are always in the list.
  const shown = list.find(({ id }) => id === last) ?? list[0]!;
  const main = async () => {
    await turnAll(!live);
    if (!live && access === 'ask') router.navigate(routes.app.notificationPermission);
  };
  return (
    <Page title="Notifications" testID="profile-notifications">
      {blocked ? (
        <Banner
          variant="notice"
          icon="bell"
          message="Your phone blocks messages from POS."
          actionLabel="Settings"
          onAction={() => void Linking.openSettings().catch(() => undefined)}
        />
      ) : null}
      <LockScreen kind={shown} live={live} hideNames={hideNames} />
      <RowCard>
        <SwitchLine
          icon="bell"
          label="Notifications"
          caption={live ? undefined : 'Everything is quiet'}
          value={live}
          disabled={blocked}
          onChange={() => void main()}
          last={!live}
        />
        {live ? (
          <SwitchLine
            icon="eye"
            tone="quiet"
            label="Hide names"
            caption="Others can’t read your tasks on the lock screen"
            value={hideNames}
            onChange={(next) => {
              // Shown with a message that has a name in it, if there is one.
              const named = list.find(
                (kind) => kind.on && (kind.id === 'tasks' || kind.id === 'training'),
              );
              if (named) setLast(named.id);
              hide(next);
            }}
            last
          />
        ) : null}
      </RowCard>
      {live ? (
        <>
          <SectionTitle title="What may I tell you?" />
          <RowCard>
            {list.map((kind, index) => (
              <KindLine
                key={kind.id}
                kind={kind}
                last={index === list.length - 1}
                onTurn={(next) => {
                  setLast(kind.id);
                  turn(kind.id, next);
                }}
                onTime={() => {
                  setLast(kind.id);
                  setPicking(kind);
                }}
                onOption={() => {
                  setLast(kind.id);
                  otherOption(kind.id);
                }}
              />
            ))}
          </RowCard>
          {isProgramsBuildEnabled() ? (
            <Small>Habits of a program have their own time inside the program.</Small>
          ) : null}
        </>
      ) : null}
      {picking ? (
        <TimePicker
          kind={picking}
          onPick={(time) => setTime(picking.id, time)}
          onClose={() => setPicking(undefined)}
        />
      ) : null}
    </Page>
  );
}

function KindLine({
  kind,
  last,
  onTurn,
  onTime,
  onOption,
}: {
  kind: KindState;
  last: boolean;
  onTurn: (on: boolean) => void;
  onTime: () => void;
  onOption: () => void;
}) {
  const { daylight } = useTheme();
  const { icon, tone, label, when, on, time, option, resting } = kind;
  const more =
    time !== undefined
      ? { title: 'Time', value: clockLabel(time), onPress: onTime }
      : option !== undefined
        ? { title: 'Moment', value: option, onPress: onOption }
        : undefined;
  return (
    <View>
      <SwitchLine
        icon={icon}
        tone={tone}
        label={label}
        caption={resting ?? when}
        value={on}
        disabled={Boolean(resting)}
        onChange={onTurn}
        last={last || Boolean(on && more)}
      />
      {on && more ? (
        <View style={{ paddingLeft: 50, marginTop: -8 }}>
          <Row
            title={more.title}
            value={more.value}
            spoken={`${label} ${more.title.toLowerCase()}, ${more.value}`}
            last
            onPress={more.onPress}
          />
          {last ? null : (
            <View
              style={{
                height: 1,
                marginLeft: -34,
                marginRight: 16,
                backgroundColor: daylight.layered.divider,
              }}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

function TimePicker({
  kind,
  onPick,
  onClose,
}: {
  kind: KindState;
  onPick: (time: string) => void;
  onClose: () => void;
}) {
  const zone = resolveTimeZone() ?? 'UTC';
  const today = localDate(new Date(), zone);
  const instant = wallTimeCandidates(today, kind.time ?? '08:00', zone)[0];
  return (
    <NativePicker
      mode="time"
      zone={zone}
      label={`${kind.label} time`}
      value={instant ? new Date(instant) : pickerDate(today, zone)}
      onConfirm={(chosen) => onPick(wallClock(chosen, zone))}
      onConfirmWall={(wall) => onPick(wall.clock)}
      onClose={onClose}
    />
  );
}
