/**
 * While POS is open, a firing reminder shows a banner and the list entry, with no sound and no
 * badge. Imports the specific handler file, never the package root.
 *
 * Several parts of the app may want the handler on at once (the signed-in app and the developer
 * screen), so each one names itself as an owner. The handler is cleared (null) only when the last
 * owner lets go; one owner leaving never turns it off for the others.
 */
export type HandlerModule = Pick<
  typeof import('expo-notifications/build/NotificationsHandler'),
  'setNotificationHandler'
>;

const load = (): Promise<HandlerModule> => import('expo-notifications/build/NotificationsHandler');

export const foregroundBannerHandler = {
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
};

const owners = new Set<string>();

export async function installForegroundBannerHandler(
  owner: string,
  loadModule: () => Promise<HandlerModule> = load,
): Promise<boolean> {
  owners.add(owner);
  try {
    (await loadModule()).setNotificationHandler(foregroundBannerHandler);
    return true;
  } catch {
    return false;
  }
}

export async function clearForegroundHandler(
  owner: string,
  loadModule: () => Promise<HandlerModule> = load,
): Promise<boolean> {
  owners.delete(owner);
  if (owners.size > 0) return true; // someone else still needs the banner
  try {
    (await loadModule()).setNotificationHandler(null);
    return true;
  } catch {
    return false;
  }
}

/** For tests. */
export function foregroundHandlerOwners(): string[] {
  return [...owners];
}
