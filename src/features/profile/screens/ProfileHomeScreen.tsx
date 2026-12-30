import { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import Constants from 'expo-constants';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { BottomSheet, DayText, GlassCard, Icon } from '@/design-system/daylight';
import { useThemePreference } from '@/design-system/theme';
import { APP_NAME } from '@/config/appName';
import { isRemindersBuildEnabled } from '@/config/env';
import { displayInitials } from '@/features/app-shell/ShellHeader';
import { useShellDestination } from '@/features/app-shell/useShellDestination';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import { useSession } from '@/features/auth/session';
import { Action, Row, RowCard } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { useAfterSheet } from '@/features/workout/components/useAfterSheet';
import { lookLabel } from '../components/LookPicker';
import { Initials, Page, Small, useSay } from '../components/Page';
import { useKinds } from '../data/useKinds';
import { useNotificationAccess } from '../data/useNotificationAccess';
import { useOffline, useProfile } from '../data/useProfile';
import { kindsLine } from '../logic/kinds';
import { profileRoutes } from '../routes';

/** Behind the avatar: who you are, the four groups, and the way out. */
export function ProfileHomeScreen() {
  const open = useShellDestination();
  const router = useRouter();
  const session = useSession();
  const { profile } = useProfile();
  const { preference } = useThemePreference();
  const [leaving, setLeaving] = useState(false);
  const { say, toast } = useSay();
  const kept = useLocalSearchParams<{ kept?: string }>().kept === '1';
  const tell = useRef(say);
  tell.current = say;
  useEffect(() => {
    if (!kept) return;
    tell.current('Good. Nothing was changed');
    router.setParams({ kept: undefined });
  }, [kept, router]);
  const name =
    profile?.display_name ??
    (session.status === 'signedIn' ? session.account.displayName : undefined);
  const version = Constants.expoConfig?.version;
  return (
    <Page title="Profile" close toast={toast} testID="profile-home">
      <GlassCard radius={24}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={['You', name, profile?.email].filter(Boolean).join(', ')}
          onPress={() => open(profileRoutes.you)}
          radius={24}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}
        >
          <Initials text={displayInitials(name)} size={60} />
          <View style={{ flex: 1, gap: 2 }}>
            <DayText variant="cardTitle">{name ?? 'You'}</DayText>
            {profile ? (
              <DayText variant="support" color="textSecondary">
                {profile.email}
              </DayText>
            ) : null}
          </View>
          <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
        </Touch>
      </GlassCard>
      <RowCard>
        <Row
          icon="heart"
          tone="success"
          title="About you"
          onPress={() => open(profileRoutes.about)}
        />
        {isRemindersBuildEnabled() ? (
          <NotificationsRow onPress={() => open(profileRoutes.notifications)} />
        ) : null}
        <Row
          icon="sliders"
          tone="success"
          title="App settings"
          value={lookLabel(preference)}
          onPress={() => open(profileRoutes.app)}
        />
        <Row icon="lock" title="Privacy and data" onPress={() => open(profileRoutes.privacy)} />
        <Row
          icon="info"
          tone="quiet"
          title="Help and about"
          last
          onPress={() => open(profileRoutes.help)}
        />
      </RowCard>
      <Action kind="danger" icon="out" label="Log out" onPress={() => setLeaving(true)} />
      {version ? <Small>{`${APP_NAME} ${version}`}</Small> : null}
      <LogOutSheet open={leaving} onClose={() => setLeaving(false)} />
    </Page>
  );
}

function NotificationsRow({ onPress }: { onPress: () => void }) {
  const access = useNotificationAccess();
  const { ready, on, list } = useKinds();
  const live = on && access === 'allowed';
  const line = kindsLine(live ? list.filter((kind) => kind.on).length : 0, list.length);
  return (
    <Row
      icon="bell"
      title="Notifications"
      value={ready && access ? line : undefined}
      onPress={onPress}
    />
  );
}

function LogOutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { session } = useAuthenticationCapabilities();
  const client = useQueryClient();
  const offline = useOffline();
  const afterSheet = useAfterSheet();
  const leave = async (everywhere: boolean) => {
    try {
      const done = everywhere ? await session.logoutAll() : (await session.logout(), true);
      if (!done)
        Alert.alert(
          'Only this phone was logged out',
          'We couldn’t reach the others. Log in and try again to log them out too.',
        );
    } catch {
      // The session is over on this phone either way. Only its safe storage did not answer.
    } finally {
      client.clear();
    }
  };
  // The pages go away with the session, so the sheet has to be gone first.
  const choose = (everywhere: boolean) => {
    onClose();
    afterSheet(() => void leave(everywhere));
  };
  return (
    <BottomSheet
      visible={open}
      glass
      dismissOnBackdrop
      accessibilityLabel="Log out"
      onRequestClose={onClose}
    >
      <View style={{ gap: 5 }}>
        <DayText variant="cardTitle" accessibilityRole="header">
          Log out?
        </DayText>
        <DayText color="textSecondary">Your days stay safe in your account.</DayText>
      </View>
      <Action kind="primary" label="Log out on this phone" onPress={() => choose(false)} />
      <Action label="Log out on every phone" disabled={offline} onPress={() => choose(true)} />
      {offline ? <Small>Logging out everywhere needs a connection.</Small> : null}
      <Action label="Cancel" onPress={onClose} />
    </BottomSheet>
  );
}
