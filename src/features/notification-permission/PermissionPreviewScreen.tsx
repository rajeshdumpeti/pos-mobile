import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { routes } from '@/navigation';
import type { PermissionState } from './controller';
import { NotificationPermissionView } from './NotificationPermissionView';

const fallback: PermissionState = {
  phase: 'ready',
  permission: { authorization: 'notDetermined', canAskAgain: true },
};
const states: Record<string, PermissionState> = {
  'not-asked': {
    phase: 'ready',
    permission: { authorization: 'notDetermined', canAskAgain: true },
  },
  granted: { phase: 'ready', permission: { authorization: 'authorized', canAskAgain: false } },
  provisional: { phase: 'ready', permission: { authorization: 'provisional', canAskAgain: true } },
  ephemeral: { phase: 'ready', permission: { authorization: 'ephemeral', canAskAgain: true } },
  denied: { phase: 'ready', permission: { authorization: 'denied', canAskAgain: false } },
  unsupported: {
    phase: 'ready',
    permission: { authorization: 'unsupported', canAskAgain: false },
  },
  busy: { phase: 'requesting', permission: { authorization: 'notDetermined', canAskAgain: true } },
  failed: { phase: 'error', failure: 'check' },
};

/**
 * Dev only. The permission screen has no entry point in the app (Notifications v1 asks only from
 * a contextual moment), so this shows each of its states for review. Open
 * `pos:///dev/notification-permission-preview?state=denied`. Not reachable in a release build.
 */
export function PermissionPreviewScreen() {
  const params = useLocalSearchParams<{ state?: string }>();
  const router = useRouter();
  if (!__DEV__) return <Redirect href={routes.app.index} />;
  const key = Array.isArray(params.state) ? params.state[0] : params.state;
  const state = states[key ?? 'not-asked'] ?? fallback;
  const close = () => router.back();
  return (
    <NotificationPermissionView
      state={state}
      enable={close}
      retry={close}
      settings={close}
      close={close}
    />
  );
}
