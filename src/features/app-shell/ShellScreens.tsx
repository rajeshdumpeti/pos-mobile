import { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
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
import { TabScreen } from './TabScreen';
import { routes, useSafeNavigation } from '@/navigation';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import { useSession } from '@/features/auth/session';
import { LegalLinkFailure, LegalRows, useLegalLinks } from './LegalLinks';
import { useShellDestination } from './useShellDestination';
import { WaterProfileSection } from '@/features/water/components/WaterSwitches';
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
    <TabScreen testID={`${title.toLowerCase()}-screen`} headerOrnament>
      <ShellHeader title={title} />
      <StateCard tone="notice" icon={icon} title="Coming soon" body={body} />
    </TabScreen>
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
  /** The round button at the left: "back" is the arrow (pages), "close" is the X (sheets). */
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
          {button}
          <DayText
            variant="heading"
            accessibilityRole="header"
            style={{ flex: 1, textAlign: 'center' }}
          >
            {title}
          </DayText>
          <View style={{ width: 44 }} />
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
    links = useLegalLinks(),
    open = useShellDestination();
  const { daylight } = useTheme();
  const pending = useRef(false),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const signedIn = useSession();
  const name = signedIn.status === 'signedIn' ? signedIn.account.displayName?.trim() : undefined;
  const version = Constants.expoConfig?.version;
  return (
    <SecondaryScreen title="Profile" modal>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: daylight.colors.dusk,
          }}
        >
          <DayText variant="heading" color="onDusk">
            {displayInitials(name)}
          </DayText>
        </View>
        {name ? (
          <DayText variant="cardTitle" style={{ flex: 1 }}>
            {name}
          </DayText>
        ) : null}
      </View>
      <ListGroup glass>
        <ListRow
          glass
          title="Privacy and data"
          leadingIcon="shield"
          size="compact"
          trailing="chevron"
          divider={links.rows.length > 0}
          accessibilityHint="Opens Privacy and data"
          onPress={() => open(routes.app.privacy)}
        />
        <LegalRows links={links} />
      </ListGroup>
      <LegalLinkFailure links={links} />
      <WaterProfileSection />
      <ListGroup glass>
        <ListRow
          glass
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

/** Privacy and data: what happens to your voice and your plan, and the legal links. */
export function PrivacyDataScreen() {
  const links = useLegalLinks();
  return (
    <SecondaryScreen title="Privacy and data" modal>
      <ListGroup glass>
        <ListRow
          glass
          title="Voice is turned into text on your iPhone. POS never keeps your audio."
          leadingIcon="mic"
          size="compact"
          divider
        />
        <ListRow
          glass
          title="Your plan is stored with your account and is never sold or used for ads."
          leadingIcon="shield"
          size="compact"
        />
      </ListGroup>
      {links.rows.length > 0 ? (
        <ListGroup glass>
          <LegalRows links={links} />
        </ListGroup>
      ) : null}
      <LegalLinkFailure links={links} />
    </SecondaryScreen>
  );
}
