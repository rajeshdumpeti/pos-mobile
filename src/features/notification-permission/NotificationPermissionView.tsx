import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Banner,
  Button,
  DayText,
  Icon,
  RoundButton,
  SkeletonGroup,
  Skeleton,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { PermissionState } from './controller';

export function NotificationPermissionView({
  state,
  enable,
  retry,
  settings,
  close,
}: {
  state: PermissionState;
  enable: () => void;
  retry: () => void;
  settings: () => void;
  close: () => void;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const permission = state.permission;
  const granted = permission?.authorization === 'authorized';
  const limited =
    permission?.authorization === 'provisional' || permission?.authorization === 'ephemeral';
  const unsupported = permission?.authorization === 'unsupported';
  const busy =
    state.phase === 'checking' || state.phase === 'requesting' || state.phase === 'openingSettings';
  const canRequest = permission?.canAskAgain && !granted && !unsupported;
  const denied =
    permission?.authorization === 'denied' ||
    (permission && !permission.canAskAgain && !granted && !limited && !unsupported);
  const title = granted
    ? "You're all set!"
    : permission?.authorization === 'provisional'
      ? 'Quiet notifications are enabled'
      : permission?.authorization === 'ephemeral'
        ? 'Temporary notification access'
        : denied
          ? 'You’re in control'
          : 'Stay on track with notifications';
  const card = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: daylight.radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  } as const;
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', padding: 16 }}>
        <RoundButton
          icon="close"
          tone="soft"
          accessibilityLabel="Close notification permission"
          onPress={close}
        />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 16, gap: 22, flexGrow: 1 }}
      >
        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ alignItems: 'center', paddingVertical: 20 }}
        >
          <View
            style={{
              width: 112,
              height: 112,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 32,
              backgroundColor: granted ? colors.successSoft : colors.accentSoft,
            }}
          >
            <Icon
              name={granted ? 'check' : 'bell'}
              size={52}
              color={granted ? 'success' : 'accentStrong'}
            />
          </View>
        </View>
        <View style={{ gap: 12 }} accessibilityLiveRegion="polite">
          <DayText variant="title" accessibilityRole="header">
            {title}
          </DayText>
          <DayText variant="bodyLarge" color="textSecondary">
            {granted
              ? 'Notification permission is enabled on this device.'
              : permission?.authorization === 'provisional'
                ? 'iOS allows quiet notifications. This is not full alert permission. You can still use POS without alerts.'
                : permission?.authorization === 'ephemeral'
                  ? 'iOS has granted temporary notification access. This is not permanent alert permission. You can still use POS without notifications.'
                  : denied
                    ? 'You can still use POS without notifications. You decide whether to enable them.'
                    : 'Get gentle reminders for your Today tasks and upcoming Plan items.'}
          </DayText>
        </View>
        {!granted && !limited && !denied && !unsupported && (
          <View style={{ gap: 12 }}>
            {(
              [
                ['sun', 'Timely reminders', 'For your daily tasks'],
                ['cal', 'Upcoming plans', 'Reminders for scheduled items'],
              ] as readonly (readonly [DaylightIconName, string, string])[]
            ).map(([icon, heading, detail]) => (
              <View key={heading} style={card}>
                <Icon name={icon} size={26} color="accentStrong" />
                <View style={{ flex: 1, gap: 4 }}>
                  <DayText variant="label">{heading}</DayText>
                  <DayText color="textSecondary">{detail}</DayText>
                </View>
              </View>
            ))}
          </View>
        )}
        {busy && (
          <SkeletonGroup
            accessibilityLabel={
              state.phase === 'requesting'
                ? 'Waiting for notification permission'
                : state.phase === 'openingSettings'
                  ? 'Opening device settings'
                  : 'Checking notification permission'
            }
          >
            <Skeleton height={20} width="60%" radius="chip" />
          </SkeletonGroup>
        )}
        {state.failure && (
          <Banner
            variant="error"
            alert
            message={
              state.failure === 'settings'
                ? 'Device settings could not be opened. You can open them manually or return to POS.'
                : state.failure === 'request'
                  ? 'Permission could not be requested. You can try again or keep using POS.'
                  : 'Permission could not be checked. Check again or keep using POS.'
            }
          />
        )}
        {unsupported && (
          <DayText color="textSecondary">
            Notification permission is available in the iOS or Android app. You can keep using POS
            here.
          </DayText>
        )}
        {(granted || limited || denied) && (
          <View style={card}>
            <Icon name="bell" size={22} color="textSecondary" />
            <DayText color="textSecondary" style={{ flex: 1 }}>
              You can manage notification permission and alert options in your device settings.
            </DayText>
          </View>
        )}
        <View style={{ flex: 1 }} />
        <View style={{ gap: 10 }}>
          {granted ? (
            <Button label="Continue" onPress={close} />
          ) : state.failure === 'check' ? (
            <Button label="Check again" disabled={busy} onPress={retry} />
          ) : canRequest ? (
            <Button label="Enable Notifications" disabled={busy} onPress={enable} />
          ) : !busy && permission && !unsupported ? (
            <Button label="Open Settings" onPress={settings} />
          ) : null}
          {!granted && <Button label="Not now" variant="text" onPress={close} />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
