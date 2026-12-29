import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { routes } from '@/navigation/routes';
import type { AuthFailure } from '../../domain';
import { useAuthenticationCapabilities } from '../AuthenticationIntegrationProvider';
import { arrival } from '../arrival';
import { mapApiErrorToAuthFailure } from '../mapApiFailure';
import type { RegistrationPolicy } from '../registrationWorkflow';
import { useAuthenticationConnectivity } from '../useConnectivity';
import type { GoogleStep } from './googleWorkflow';

const OFFLINE: AuthFailure = {
  kind: 'transport',
  category: 'offline',
  message: 'You’re offline. Google needs internet.',
};

/** Everything a page needs for "Continue with Google". One tap at a time. */
export function useGoogle({
  onStep,
  onSignedIn,
}: {
  onStep: (step: GoogleStep) => void;
  onSignedIn: () => void;
}) {
  const { google } = useAuthenticationCapabilities();
  const offline = useAuthenticationConnectivity() === 'offline';
  const person = useSyncExternalStore(google.subscribe, google.getPerson, google.getPerson);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [failure, setFailure] = useState<AuthFailure>();
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  const once = async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setClosed(false);
    setFailure(undefined);
    if (offline) {
      running.current = false;
      return setFailure(OFFLINE);
    }
    setBusy(true);
    try {
      await work();
    } catch (error) {
      if (mounted.current) setFailure(mapApiErrorToAuthFailure(error));
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const arrive = (fresh: boolean, name?: string) => {
    arrival.start({ fresh, name });
    if (mounted.current) onSignedIn();
  };
  return {
    available: google.available(),
    person,
    busy,
    closed,
    failure,
    choose: () =>
      once(async () => {
        const outcome = await google.start();
        if (outcome === 'signedIn') return arrive(false);
        if (!mounted.current) return;
        if (outcome === 'closed') setClosed(true);
        else onStep(outcome);
      }),
    createAccount: (policy: RegistrationPolicy) =>
      once(async () => {
        const name = person?.name;
        await google.createAccount(policy);
        arrive(true, name);
      }),
    connect: (password: string) =>
      once(async () => {
        await google.connect(password);
        arrive(false);
      }),
    clear: google.clear,
  };
}

export const useGoogleAvailable = () => useAuthenticationCapabilities().google.available();

/** Where the missing step is asked for. */
export const googleStepRoutes = {
  newAccount: routes.auth.googleNew,
  password: routes.auth.googleConnect,
} as const satisfies Record<GoogleStep, string>;
