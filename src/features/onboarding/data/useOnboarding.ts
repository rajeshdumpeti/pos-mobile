import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, createAuthorizedHttpClient } from '@/api';
import { appConfig } from '@/config/env';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { useSession } from '@/features/auth/session';
import type { OnboardingChange, OnboardingResource } from '../types';
import { onboardingFailure, type OnboardingFailure } from './failure';
import { onboardingKey } from './keys';
import { createOnboardingService } from './service';

export const onboardingService = createOnboardingService(
  createAuthorizedHttpClient({ baseUrl: appConfig.apiUrl }),
);

const isConflict = (error: unknown) => error instanceof ApiError && error.metadata.status === 409;

/**
 * The newest answer counts. If another phone saved in between, the same change is sent once more
 * on top of it. A change holds only what the person touched, so nothing else is overwritten.
 */
export async function sendLatest<T>(
  version: number,
  send: (version: number) => Promise<T>,
  read: () => Promise<OnboardingResource>,
): Promise<T> {
  try {
    return await send(version);
  } catch (error) {
    if (!isConflict(error)) throw error;
    return send((await read()).version);
  }
}

/** The saved answers, and one way to change them. Changes run one after another. */
export function useOnboarding(enabled = true) {
  const auth = useAuthenticationCapabilities();
  const client = useQueryClient();
  const offline = useAuthenticationConnectivity() === 'offline';
  const credential = auth.getAccessCredential?.();
  const session = useSession();
  const account = session.status === 'signedIn' ? session.account.accountId : '';
  const key = onboardingKey(account);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<OnboardingFailure>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const query = useQuery({
    queryKey: key,
    enabled: enabled && Boolean(credential && account),
    staleTime: 60_000,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => onboardingService.get(credential!, signal),
  });
  const { refetch } = query;
  const broken = query.isError && !query.data;
  // Back online: go on without a tap.
  useEffect(() => {
    if (enabled && broken && !offline) void refetch();
    // Only when the connection changes, never in a loop.
  }, [offline]);

  const send = (
    write: (credential: string, version: number) => Promise<OnboardingResource>,
  ): Promise<OnboardingResource> => {
    const run = async () => {
      const current = auth.getAccessCredential?.();
      if (!current) throw new ApiError('cancelled', 'Onboarding access changed.');
      const known = client.getQueryData<OnboardingResource>(key);
      const saved = await sendLatest(
        (known ?? (await onboardingService.get(current))).version,
        (version) => write(current, version),
        () => onboardingService.get(current),
      );
      client.setQueryData(key, saved);
      return saved;
    };
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => undefined);
    return next;
  };
  const save = (change: OnboardingChange) =>
    send((current, version) =>
      onboardingService.patch(current, { ...change, expected_version: version }),
    );
  /** Finishing twice is fine: the server answers the same. Then the session learns about it. */
  const complete = async () => {
    await send((current, version) => onboardingService.complete(current, version));
    await auth.session.refresh();
    const state = auth.session.getState();
    if (state.status !== 'signedIn' || state.account.onboardingRequired)
      throw new ApiError('invalidResponse', 'Session did not confirm onboarding completion.');
  };
  /** Runs one change the person waits for. False: it failed, and `failure` says why. */
  const attempt = async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setFailure(undefined);
    try {
      await work();
      return true;
    } catch (error) {
      if (mounted.current) setFailure(onboardingFailure(error));
      return false;
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  return {
    data: query.data,
    loading: query.isPending && query.fetchStatus !== 'idle',
    broken,
    offline,
    refresh: () => void refetch(),
    save,
    complete,
    attempt,
    busy,
    failure,
    forgive: () => setFailure(undefined),
  };
}
