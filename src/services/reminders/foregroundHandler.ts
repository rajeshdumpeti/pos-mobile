/**
 * While POS is open, a firing reminder shows a banner and the list entry, with no sound and no
 * badge. N1 installs this only from the developer screen. Imports the specific handler file, never
 * the package root.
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

export async function installForegroundBannerHandler(
  loadModule: () => Promise<HandlerModule> = load,
): Promise<boolean> {
  try {
    (await loadModule()).setNotificationHandler(foregroundBannerHandler);
    return true;
  } catch {
    return false;
  }
}

export async function clearForegroundHandler(
  loadModule: () => Promise<HandlerModule> = load,
): Promise<boolean> {
  try {
    (await loadModule()).setNotificationHandler(null);
    return true;
  } catch {
    return false;
  }
}
