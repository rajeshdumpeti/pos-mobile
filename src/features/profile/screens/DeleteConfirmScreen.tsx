import { useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, DayText, GlassCard } from '@/design-system/daylight';
import { PasswordField } from '@/features/auth/components/AuthFields';
import { Action } from '@/features/workout/components/parts';
import { OfflineBanner, Page } from '../components/Page';
import { usePause } from '../components/usePause';
import { useDeletionSummary, useProfile, useProfileActions } from '../data/useProfile';
import { PASSWORD_MAX } from '../logic/problem';
import { goneTiles } from '../logic/tiles';
import { profileRoutes } from '../routes';

/** Step two: the password, or Google for somebody without one. After this there is no way back. */
export function DeleteConfirmScreen() {
  const router = useRouter();
  const { summary, offline } = useDeletionSummary();
  const { profile } = useProfile();
  const google = profile?.has_password === false;
  const { deleteAccount, deleteAccountWithGoogle, mounted } = useProfileActions();
  const [password, setPassword] = useState('');
  const [mistake, setMistake] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { paused, pauseUntil } = usePause();
  const field = useRef<TextInput>(null);
  const remove = async () => {
    if (busy || paused || offline) return;
    setProblem(undefined);
    if (!google && !password) {
      setMistake('Please type your password.');
      return field.current?.focus();
    }
    setMistake(undefined);
    setBusy(true);
    const failed = await (google
      ? deleteAccountWithGoogle(goneTiles(summary))
      : deleteAccount(password, goneTiles(summary)));
    if (!mounted()) return;
    setBusy(false);
    if (!failed) return;
    pauseUntil(failed.waitUntil);
    if (!google && (failed.kind === 'password' || failed.kind === 'wait')) {
      setMistake(failed.message);
      field.current?.focus();
    } else setProblem(failed.message);
  };
  return (
    <Page title="Is it really you?" testID="profile-delete-confirm">
      {offline ? <OfflineBanner>Deleting needs a connection.</OfflineBanner> : null}
      <DayText color="textSecondary">
        {google
          ? 'Google will ask who you are. After this there is no Undo.'
          : 'Type your password. After this there is no Undo.'}
      </DayText>
      {google ? null : (
        <GlassCard radius={24} style={{ padding: 16 }}>
          <PasswordField
            ref={field}
            label="Password"
            value={password}
            error={mistake}
            maxLength={PASSWORD_MAX}
            autoComplete="current-password"
            textContentType="password"
            onChangeText={(value) => {
              setPassword(value);
              setMistake(undefined);
            }}
          />
        </GlassCard>
      )}
      {problem ? <Banner variant="error" alert message={problem} /> : null}
      <Action
        kind="danger"
        icon="trash"
        label={google ? 'Continue with Google and delete' : 'Delete forever'}
        busy={busy}
        disabled={offline || paused}
        onPress={() => void remove()}
      />
      <Action
        kind="primary"
        label="Keep my account"
        disabled={busy}
        onPress={() => router.dismissTo({ pathname: profileRoutes.home, params: { kept: '1' } })}
      />
    </Page>
  );
}
