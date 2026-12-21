import React from 'react';
import { Redirect, usePathname } from 'expo-router';

import { RestoringScreen } from '@/design-system/daylight';
import { ConnectedResetPasswordScreen } from '@/features/auth/screens/ResetPasswordScreen';

import { useNavigationAccess } from './NavigationAccessProvider';
import { shouldRedirectAuthRoute } from './navigationPolicy';
import { routes } from './routes';

export function NavigationRestoringScreen() {
  return (
    <RestoringScreen
      testID="navigation-restoring"
      accessibilityLabel="Restoring access"
      text="Preparing POS…"
    />
  );
}

export function AuthRouteBoundary({ children }: React.PropsWithChildren) {
  const status = useNavigationAccess();
  const pathname = usePathname();

  if (status === 'checking') return <NavigationRestoringScreen />;
  if (shouldRedirectAuthRoute(status, pathname))
    return <Redirect href={status === 'onboarding' ? routes.onboarding.index : routes.app.index} />;
  return children;
}

export function ProtectedAppBoundary({ children }: React.PropsWithChildren) {
  const status = useNavigationAccess();
  if (status === 'checking') return <NavigationRestoringScreen />;
  if (status === 'signedOut') return <Redirect href={routes.auth.welcome} />;
  if (status === 'onboarding') return <Redirect href={routes.onboarding.index} />;
  return children;
}

export function OnboardingBoundary({ children }: React.PropsWithChildren) {
  const status = useNavigationAccess();
  if (status === 'checking') return <NavigationRestoringScreen />;
  if (status === 'signedOut') return <Redirect href={routes.auth.welcome} />;
  if (status === 'signedIn') return <Redirect href={routes.app.index} />;
  return children;
}

export function ResetPasswordRouteBoundary() {
  return <ConnectedResetPasswordScreen />;
}
