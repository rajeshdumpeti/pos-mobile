import { useSyncExternalStore } from 'react';
import { useAuthenticationCapabilities } from './AuthenticationIntegrationProvider';

export function useSignedInBefore(): boolean {
  const { signedInBefore } = useAuthenticationCapabilities();
  return useSyncExternalStore(signedInBefore.subscribe, signedInBefore.get, signedInBefore.get);
}
