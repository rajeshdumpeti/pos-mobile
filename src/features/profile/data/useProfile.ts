import { useEffect, useRef } from 'react';
import { Keyboard } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isProfileBuildEnabled } from '@/config/env';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import {
  GoogleAccountError,
  googleAccount,
} from '@/features/auth/integration/google/googleAccount';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { planningKeys, usePlanning } from '@/features/today/PlanningProvider';
import { workoutKeys } from '@/features/workout/data/keys';
import { signedInBefore } from '@/services/signedInBefore';
import { problemOf, type Problem } from '../logic/problem';
import type { Tile } from '../logic/tiles';
import type { DeletionProof, ProfileChange } from '../types';
import { farewell } from './farewell';
import { forgetAccountOnPhone } from './forgetPhone';
import { profileService } from './service';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const profileKeys = {
  profile: (account: string) => [...planningKeys.account(account), 'profile'] as const,
  summary: (account: string) => [...planningKeys.account(account), 'deletion-summary'] as const,
};

export const useOffline = () => useAuthenticationConnectivity() === 'offline';

/** Name, email and the weight unit. */
export function useProfile() {
  const planning = usePlanning();
  const offline = useOffline();
  const query = useQuery({
    queryKey: profileKeys.profile(planning.account),
    enabled: isProfileBuildEnabled() && !offline,
    retry: false,
    staleTime: 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => profileService.profile(planning.credential(), signal),
  });
  return {
    profile: query.data,
    offline,
    problem: query.error && !query.data ? problemOf(query.error) : undefined,
    refresh: () => void query.refetch(),
  };
}

/** The numbers on the first delete page. Read fresh each time. */
export function useDeletionSummary() {
  const planning = usePlanning();
  const offline = useOffline();
  const query = useQuery({
    queryKey: profileKeys.summary(planning.account),
    enabled: !offline,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => profileService.deletionSummary(planning.credential(), signal),
  });
  return {
    summary: query.data,
    loading: !offline && query.isPending,
    offline,
    off: query.error instanceof ApiError && query.error.metadata.code === 'profile_not_enabled',
  };
}

/** Undefined means it worked. */
type Outcome = Promise<Problem | undefined>;
const LATE_WRITES_MS = 2_000;

export function useProfileActions() {
  const planning = usePlanning();
  const client = useQueryClient();
  const { session, passwordRecovery } = useAuthenticationCapabilities();
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** One change at a time. Nothing typed here is kept: no query, no mutation, no log. */
  const once = async (work: () => Promise<void>): Outcome => {
    if (running.current) return { kind: 'other', message: '' };
    running.current = true;
    try {
      await work();
      return undefined;
    } catch (error) {
      return problemOf(error);
    } finally {
      running.current = false;
    }
  };

  /** Gone on the server first. Only then does this phone forget it. */
  const remove = async (proof: DeletionProof, tiles: readonly Tile[]) => {
    const { account } = planning;
    await profileService.deleteAccount(planning.credential(), proof);
    Keyboard.dismiss();
    farewell.start(tiles);
    await session.clear().catch(() => undefined);
    client.clear();
    await signedInBefore.forget();
    await forgetAccountOnPhone(account);
    // Something may still have been writing when the app closed around it.
    setTimeout(() => void forgetAccountOnPhone(account), LATE_WRITES_MS);
  };

  return {
    mounted: () => mounted.current,
    change: (changes: ProfileChange) =>
      once(async () => {
        const key = profileKeys.profile(planning.account);
        const saved = await profileService.change(planning.credential(), changes);
        if (!planning.current()) return;
        // A read that started before this save must not put the old answer back.
        await client.cancelQueries({ queryKey: key });
        client.setQueryData(key, saved);
        if (changes.display_name !== undefined) session.rename(saved.display_name);
        if (changes.weight_unit !== undefined)
          void client.invalidateQueries({ queryKey: workoutKeys.all(planning.account) });
      }),
    changePassword: (current: string, next: string) =>
      once(() => profileService.changePassword(planning.credential(), current, next)),
    sendResetLink: (email: string) =>
      once(async () => {
        await passwordRecovery.request(email);
      }),
    deleteAccount: (password: string, tiles: readonly Tile[]) =>
      once(() => remove({ password }, tiles)),
    /** For somebody without a POS password: Google says who it is. */
    deleteAccountWithGoogle: (tiles: readonly Tile[]) =>
      once(async () => {
        const answer = await googleAccount.choose();
        if (answer.kind === 'closed') throw new GoogleAccountError('closed');
        try {
          await remove({ google_id_token: answer.idToken }, tiles);
        } catch (error) {
          await googleAccount.forget();
          throw error;
        }
        await googleAccount.disconnect();
      }),
  };
}
