import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, View } from 'react-native';
import Constants from 'expo-constants';
import { useQueryClient } from '@tanstack/react-query';
import {
  Banner,
  DayScreen,
  DayText,
  ListGroup,
  ListRow,
  RoundButton,
  StateCard,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { ShellHeader, displayInitials } from './ShellHeader';
import { ShellModalPanel } from './ShellModalPanel';
import { routes, useSafeNavigation } from '@/navigation';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import { useSession } from '@/features/auth/session';
import { useRegistrationPolicy } from '@/features/auth/integration/useRegistration';
/** A tab that is not built yet: its name, and one short "coming soon" card. */
export function ComingSoonScreen({
  title,
  body,
  icon,
}: {
  title: string;
  body: string;
  icon: DaylightIconName;
}) {
  return (
    <DayScreen testID={`${title.toLowerCase()}-screen`} headerOrnament>
      <ShellHeader title={title} />
      <StateCard tone="notice" icon={icon} title="Coming soon" body={body} />
    </DayScreen>
  );
}
export function SecondaryScreen({
  title,
  body,
  modal = false,
  closeIcon = 'back',
  children,
}: {
  title: string;
  /** A line under the header. Leave out when the screen has its own content. */
  body?: string;
  modal?: boolean;
  /** "back" is the round Back at the left (pages); "close" is the round X at the right (sheets). */
  closeIcon?: 'back' | 'close';
  children?: React.ReactNode;
}) {
  const navigation = useSafeNavigation();
  const { daylight } = useTheme();
  const leaving = useRef(false);
  const back = () => {
    if (leaving.current) return;
    leaving.current = true;
    if (modal) navigation.dismissOrReplace(routes.app.index);
    else navigation.backOrReplace(routes.app.index);
  };
  const content = (onBack: () => void) => {
    const button = (
      <RoundButton
        icon={closeIcon}
        tone={closeIcon === 'close' ? 'soft' : 'outlined'}
        accessibilityLabel={`Back from ${title}`}
        onPress={onBack}
      />
    );
    const inner = (
      <>
        <View
          testID="secondary-header"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
        >
          {closeIcon === 'back' ? button : null}
          <DayText
            variant={closeIcon === 'close' ? 'title' : 'heading'}
            accessibilityRole="header"
            style={{ flex: 1, textAlign: closeIcon === 'close' ? 'left' : 'center' }}
          >
            {title}
          </DayText>
          {closeIcon === 'close' ? button : <View style={{ width: 44 }} />}
        </View>
        {body ? <DayText color="textSecondary">{body}</DayText> : null}
        {children}
      </>
    );
    return modal ? (
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1, backgroundColor: daylight.colors.background }}
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        {inner}
      </ScrollView>
    ) : (
      <DayScreen contentContainerStyle={{ paddingTop: 8 }}>{inner}</DayScreen>
    );
  };
  return modal ? (
    <ShellModalPanel title={title} onDismiss={back}>
      {content}
    </ShellModalPanel>
  ) : (
    content(back)
  );
}
export function ProfileScreen() {
  const { session } = useAuthenticationCapabilities(),
    client = useQueryClient(),
    policy = useRegistrationPolicy();
  const { daylight } = useTheme();
  const pending = useRef(false),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [linkFailed, setLinkFailed] = useState(false);
  const signedIn = useSession();
  const name = signedIn.status === 'signedIn' ? signedIn.account.displayName?.trim() : undefined;
  const version = Constants.expoConfig?.version;
  const legal =
    policy.data?.mode === 'required'
      ? [
          { label: 'Terms of Service', url: policy.data.termsUrl },
          { label: 'Privacy Policy', url: policy.data.privacyUrl },
        ].filter((row) => Boolean(row.url))
      : [];
  const openLegal = async (url: string) => {
    setLinkFailed(false);
    try {
      if (!(await Linking.canOpenURL(url))) throw new Error('Unavailable legal URL');
      await Linking.openURL(url);
    } catch {
      setLinkFailed(true);
    }
  };
  return (
    <SecondaryScreen title="Profile" modal>
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 84,
            height: 84,
            borderRadius: 42,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: daylight.colors.dusk,
          }}
        >
          <DayText variant="title" color="onDusk">
            {displayInitials(name)}
          </DayText>
        </View>
        {name ? <DayText variant="heading">{name}</DayText> : null}
      </View>
      {legal.length > 0 ? (
        <ListGroup>
          {legal.map((row, index) => (
            <ListRow
              key={row.label}
              title={row.label}
              leadingIcon="doc"
              size="compact"
              trailing="chevron"
              divider={index < legal.length - 1}
              accessibilityHint={`Opens the ${row.label}`}
              onPress={() => void openLegal(row.url)}
            />
          ))}
        </ListGroup>
      ) : null}
      {linkFailed ? (
        <Banner variant="error" alert message="We couldn’t open that document. Try again." />
      ) : null}
      <ListGroup>
        <ListRow
          title="Log Out"
          accessibilityLabel="Log Out"
          leadingIcon="out"
          size="compact"
          destructive
          trailing={busy ? <ActivityIndicator color={daylight.colors.danger} /> : 'chevron'}
          disabled={busy}
          onPress={() => {
            if (pending.current) return;
            pending.current = true;
            setBusy(true);
            setFailed(false);
            void session
              .logout()
              .then(() => client.clear())
              .catch(() => setFailed(true))
              .finally(() => {
                pending.current = false;
                setBusy(false);
              });
          }}
        />
      </ListGroup>
      {failed && (
        <Banner variant="error" alert message="We couldn’t finish signing out. Try again." />
      )}
      {version ? (
        <DayText variant="caption" color="textTertiary" style={{ textAlign: 'center' }}>
          POS {version}
        </DayText>
      ) : null}
    </SecondaryScreen>
  );
}
