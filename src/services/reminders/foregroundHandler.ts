/**
 * While POS is open, a firing reminder shows a banner and the list entry, with no sound and no
 * badge. A kind may bring its own rule: a timer has to be heard, also when its page is open. Imports the specific handler file, never the package root.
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

export type ForegroundRule = () => { banner: boolean; sound: boolean };
const rules = new Map<string, ForegroundRule>();
/** One rule for each kind of reminder. Undefined takes it away. */
export function setForegroundRule(typeId: string, rule: ForegroundRule | undefined): void {
  if (rule) rules.set(typeId, rule);
  else rules.delete(typeId);
}
type Firing = { request?: { content?: { data?: Record<string, unknown> | null } } };

export const foregroundBannerHandler = {
  handleNotification: async (notification?: Firing) => {
    const typeId = notification?.request?.content?.data?.typeId;
    const rule = typeof typeId === 'string' ? rules.get(typeId)?.() : undefined;
    return {
      shouldShowBanner: rule?.banner ?? true,
      shouldShowList: rule?.banner ?? true,
      shouldPlaySound: rule?.sound ?? false,
      shouldSetBadge: false,
    };
  },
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
