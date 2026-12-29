import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, BottomSheet, TextField } from '@/design-system/daylight';
import { displayInitials } from '@/features/app-shell/ShellHeader';
import { useSession } from '@/features/auth/session';
import { Action, Row, RowCard } from '@/features/workout/components/parts';
import { CHANGE_LATER, Initials, OfflineBanner, Page, useSay } from '../components/Page';
import { useProfile, useProfileActions } from '../data/useProfile';
import { NAME_MAX, readProblem } from '../logic/problem';
import { profileRoutes } from '../routes';
import { useSaved } from '../components/saved';

/** Name, password and email. */
export function YouScreen() {
  const router = useRouter();
  const session = useSession();
  const { profile, offline, problem, refresh } = useProfile();
  const { say, toast } = useSay();
  const [editing, setEditing] = useState(false);
  const shown = useSaved('password', () => say('Password changed'));
  const name =
    profile?.display_name ??
    (session.status === 'signedIn' ? session.account.displayName : undefined);
  const off = offline || !profile;
  return (
    <Page title="You" toast={toast} testID="profile-you" onShown={shown}>
      {offline ? (
        <OfflineBanner>{CHANGE_LATER}</OfflineBanner>
      ) : problem ? (
        <Banner
          variant="error"
          message={readProblem(problem)}
          actionLabel={problem.kind === 'off' ? undefined : 'Try again'}
          onAction={problem.kind === 'off' ? undefined : refresh}
        />
      ) : null}
      <View style={{ alignItems: 'center', paddingVertical: 8 }}>
        <Initials text={displayInitials(name)} size={92} />
      </View>
      <RowCard>
        <Row
          icon="user"
          title="Name"
          value={name}
          disabled={off}
          onPress={() => setEditing(true)}
        />
        {/* Somebody who joined with Google has no POS password to change. */}
        {profile?.has_password === false ? null : (
          <Row
            icon="lock"
            tone="quiet"
            title="Password"
            value="Change"
            disabled={off}
            onPress={() => router.navigate(profileRoutes.password)}
          />
        )}
        {profile?.google_connected ? (
          <Row icon="user" tone="quiet" title="Google" line="Connected. You can sign in with it." />
        ) : null}
        <Row
          icon="mail"
          tone="quiet"
          title="Email"
          line={profile?.email ?? (off ? 'Not loaded' : '')}
          last
        />
      </RowCard>
      <BottomSheet
        visible={editing}
        glass
        dismissOnBackdrop
        accessibilityLabel="Change your name"
        onRequestClose={() => setEditing(false)}
      >
        {/* A new key on opening: what was typed and not saved last time is gone. */}
        <NameForm
          key={String(editing)}
          name={profile?.display_name ?? ''}
          onDone={(saved) => {
            setEditing(false);
            if (saved) say('Saved');
          }}
        />
      </BottomSheet>
    </Page>
  );
}

function NameForm({ name, onDone }: { name: string; onDone: (saved: boolean) => void }) {
  const { change, mounted } = useProfileActions();
  const [text, setText] = useState(name);
  const [mistake, setMistake] = useState<string>();
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const next = text.trim().replace(/\s+/g, ' ');
    if (!next) return setMistake('Please type a name.');
    if (next === name) return onDone(false);
    setBusy(true);
    const problem = await change({ display_name: next });
    if (!mounted()) return;
    setBusy(false);
    if (problem) setMistake(problem.message);
    else onDone(true);
  };
  return (
    <>
      <TextField
        label="Your name"
        formField
        autoFocus
        value={text}
        maxLength={NAME_MAX}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        error={mistake}
        onChangeText={(value) => {
          setText(value);
          setMistake(undefined);
        }}
        onSubmitEditing={() => void save()}
      />
      <Action kind="primary" label="Save" busy={busy} onPress={() => void save()} />
      <Action label="Cancel" disabled={busy} onPress={() => onDone(false)} />
    </>
  );
}
