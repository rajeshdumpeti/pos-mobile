import { useRef, useState } from 'react';
import { View, type TextInput } from 'react-native';
import { Banner, BottomSheet, DayText, GlassCard } from '@/design-system/daylight';
import { PasswordField } from '@/features/auth/components/AuthFields';
import { Action } from '@/features/workout/components/parts';
import { routes, useSafeNavigation } from '@/navigation';
import { CHANGE_LATER, OfflineBanner, Page, Small } from '../components/Page';
import { leaveSaved } from '../components/saved';
import { usePause } from '../components/usePause';
import { useOffline, useProfile, useProfileActions } from '../data/useProfile';
import { PASSWORD_MAX, PASSWORD_MIN, passwordMistake } from '../logic/problem';

/** The password now, and a new one. */
export function PasswordScreen() {
  const { backOrReplace } = useSafeNavigation();
  const offline = useOffline();
  const { profile } = useProfile();
  const { changePassword, mounted } = useProfileActions();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [mistakes, setMistakes] = useState<{ current?: string; next?: string; page?: string }>({});
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const { paused, pauseUntil } = usePause();
  const first = useRef<TextInput>(null);
  const second = useRef<TextInput>(null);
  const fix = (field: 'current' | 'next', message: string) => {
    setMistakes({ [field]: message });
    (field === 'current' ? first : second).current?.focus();
  };
  const save = async () => {
    if (busy || paused || offline) return;
    const mistake = passwordMistake(current, next);
    if (mistake) return fix(mistake.field, mistake.message);
    setMistakes({});
    setBusy(true);
    const problem = await changePassword(current, next);
    if (!mounted()) return;
    setBusy(false);
    if (!problem) {
      leaveSaved('password');
      return backOrReplace(routes.app.index);
    }
    pauseUntil(problem.waitUntil);
    if (problem.kind === 'password' || problem.kind === 'wait') fix('current', problem.message);
    else if (problem.kind === 'same') fix('next', problem.message);
    else setMistakes({ page: problem.message });
  };
  return (
    <Page title="Change password" testID="profile-password">
      {offline ? <OfflineBanner>{CHANGE_LATER}</OfflineBanner> : null}
      <GlassCard radius={24} style={{ padding: 16, gap: 16 }}>
        <PasswordField
          ref={first}
          label="Password now"
          value={current}
          error={mistakes.current}
          maxLength={PASSWORD_MAX}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => second.current?.focus()}
          onChangeText={(value) => {
            setCurrent(value);
            setMistakes((now) => ({ ...now, current: undefined }));
          }}
        />
        <PasswordField
          ref={second}
          label="New password"
          value={next}
          error={mistakes.next}
          hint={`At least ${PASSWORD_MIN} letters or numbers. A short sentence is easy to remember.`}
          maxLength={PASSWORD_MAX}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={() => void save()}
          onChangeText={(value) => {
            setNext(value);
            setMistakes((now) => ({ ...now, next: undefined }));
          }}
        />
      </GlassCard>
      {mistakes.page ? <Banner variant="error" alert message={mistakes.page} /> : null}
      <Action
        kind="primary"
        label="Save password"
        busy={busy}
        disabled={offline || paused}
        onPress={() => void save()}
      />
      <Action
        label="I forgot my password"
        disabled={offline || busy || !profile}
        onPress={() => setForgot(true)}
      />
      <Small>You stay logged in here. Other phones are logged out.</Small>
      <BottomSheet
        visible={forgot}
        glass
        dismissOnBackdrop
        accessibilityLabel="I forgot my password"
        onRequestClose={() => setForgot(false)}
      >
        <Forgot
          key={String(forgot)}
          email={profile?.email ?? ''}
          onClose={() => setForgot(false)}
        />
      </BottomSheet>
    </Page>
  );
}

function Forgot({ email, onClose }: { email: string; onClose: () => void }) {
  const { sendResetLink, mounted } = useProfileActions();
  const [state, setState] = useState<'ask' | 'busy' | 'sent'>('ask');
  const [problem, setProblem] = useState<string>();
  const send = async () => {
    setState('busy');
    setProblem(undefined);
    const failed = await sendResetLink(email);
    if (!mounted()) return;
    setState(failed ? 'ask' : 'sent');
    setProblem(failed?.message);
  };
  const sent = state === 'sent';
  return (
    <>
      <View style={{ gap: 5 }} accessibilityLiveRegion="polite">
        <DayText variant="cardTitle" accessibilityRole="header">
          {sent ? 'Check your email' : 'Get a link by email?'}
        </DayText>
        <DayText color="textSecondary">
          {sent
            ? `If everything went well, a link is on its way to ${email}. Open it on this phone.`
            : `We send a link to ${email}. With it you choose a new password. Then you log in again on every phone.`}
        </DayText>
      </View>
      {problem ? <Banner variant="error" alert message={problem} /> : null}
      {sent ? null : (
        <Action
          kind="primary"
          label="Send the link"
          busy={state === 'busy'}
          onPress={() => void send()}
        />
      )}
      <Action label={sent ? 'Close' : 'Cancel'} disabled={state === 'busy'} onPress={onClose} />
    </>
  );
}
