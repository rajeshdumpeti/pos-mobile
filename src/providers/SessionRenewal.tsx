import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthenticationCapabilities } from '@/features/auth/integration';

/**
 * Keeps the access token fresh without anyone noticing (AUTH-M1). It renews when the app returns
 * to the foreground and when the network comes back, and after an offline start it refetches what
 * could not load before the first renewal. The renewal itself, and the timer that renews a minute
 * before expiry, live in the session workflow.
 */
export function SessionRenewal() {
  const { session, connectivity } = useAuthenticationCapabilities();
  const client = useQueryClient();
  useEffect(() => {
    const renew = () => {
      void Promise.resolve(session.renewIfNeeded()).catch(() => undefined);
    };
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') renew();
    });
    let last = connectivity.getState();
    const stopConnectivity = connectivity.subscribe(() => {
      const next = connectivity.getState();
      if (next === 'online' && last !== 'online') renew();
      last = next;
    });
    const stopRenewed = session.subscribeRenewed(() => {
      void client.invalidateQueries();
    });
    return () => {
      appState.remove();
      stopConnectivity();
      stopRenewed();
    };
  }, [session, connectivity, client]);
  return null;
}
