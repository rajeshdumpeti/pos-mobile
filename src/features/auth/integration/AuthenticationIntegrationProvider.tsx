import React, { createContext, useContext, useState } from 'react';
import { appConfig } from '@/config/env';
import { createHttpClient, createAuthenticationService, setAuthorizationHandler } from '@/api';
import {
  createCredentialVault,
  createSecureCredentialStorage,
  type CredentialVault,
} from './credentials';
import { inspectSessionBootstrap, type SessionBootstrapResult } from './sessionBootstrap';
import { installMarkerStore } from '@/services/installMarker';
import { signedInBefore, type SignedInBefore } from '@/services/signedInBefore';
import { createInstallGuard } from './installGuard';
import { createRegistrationWorkflow, type RegistrationWorkflow } from './registrationWorkflow';
import { createSessionWorkflow, type SessionWorkflow } from './sessionWorkflow';
import {
  createPasswordRecoveryWorkflow,
  type PasswordRecoveryWorkflow,
} from './passwordRecoveryWorkflow';
import { googleAccount } from './google/googleAccount';
import { createGoogleWorkflow, type GoogleWorkflow } from './google/googleWorkflow';
import { createConnectivityObserver, type ConnectivityObserver } from './connectivity';
export type AuthenticationCapabilities = {
  inspectBootstrap(): Promise<SessionBootstrapResult>;
  clearCredentials(): ReturnType<CredentialVault['clear']>;
  registration: RegistrationWorkflow;
  session: SessionWorkflow;
  passwordRecovery: PasswordRecoveryWorkflow;
  connectivity: ConnectivityObserver;
  google: GoogleWorkflow;
  /** Has anybody signed in on this phone before? Yes or no, nothing else. */
  signedInBefore: Pick<SignedInBefore, 'get' | 'subscribe'>;
  getAccessCredential?(): string | undefined;
};
function createDependencies(): AuthenticationCapabilities {
  const vault = createCredentialVault(createSecureCredentialStorage());
  const service = createAuthenticationService(createHttpClient({ baseUrl: appConfig.apiUrl }));
  const registration = createRegistrationWorkflow(service);
  const session = createSessionWorkflow(
    service,
    vault,
    registration,
    createInstallGuard(vault, service, installMarkerStore),
  );
  // One renewal path for every feature: a 401 renews once (shared), retries once, and ends the
  // session only when the session itself cannot be renewed.
  setAuthorizationHandler({
    renew: (rejected) => session.renewAfterUnauthorized(rejected),
    rejected: () => session.clear(),
  });
  void signedInBefore.load();
  session.subscribe(() => {
    if (session.getState().status === 'signedIn') void signedInBefore.remember();
  });
  return {
    inspectBootstrap: () => inspectSessionBootstrap(vault),
    clearCredentials: () => vault.clear(),
    registration,
    session,
    passwordRecovery: createPasswordRecoveryWorkflow(service),
    connectivity: createConnectivityObserver(),
    google: createGoogleWorkflow(googleAccount, session),
    signedInBefore,
    getAccessCredential: () => vault.getAccessCredential(),
  };
}
const Context = createContext<AuthenticationCapabilities | undefined>(undefined);
export function AuthenticationIntegrationProvider({
  children,
  capabilities,
}: {
  children: React.ReactNode;
  capabilities?: AuthenticationCapabilities;
}) {
  const [dependencies] = useState(createDependencies);
  const value = capabilities ?? dependencies;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuthenticationCapabilities() {
  const value = useContext(Context);
  if (!value) throw new Error('Authentication integration is unavailable.');
  return value;
}
