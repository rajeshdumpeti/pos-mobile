import { Redirect, useLocalSearchParams } from 'expo-router';
import { routes } from '@/navigation';
import {
  OfflineScreen,
  RateLimitedScreen,
  SecurityScreen,
} from '@/features/auth/screens/StateScreens';

/**
 * Dev only. The offline, security and too-many-attempts screens have no entry point in the app
 * today, so this shows them for review. Open
 * `pos:///dev/auth-states-preview?state=offline|security|too-many-attempts` or use the link in
 * the component gallery. Not reachable in a release build.
 */
export function AuthStatesPreviewScreen() {
  const params = useLocalSearchParams<{ state?: string }>();
  if (!__DEV__) return <Redirect href={routes.app.index} />;
  const state = Array.isArray(params.state) ? params.state[0] : params.state;
  if (state === 'security') return <SecurityScreen />;
  if (state === 'too-many-attempts') return <RateLimitedScreen />;
  return <OfflineScreen />;
}
