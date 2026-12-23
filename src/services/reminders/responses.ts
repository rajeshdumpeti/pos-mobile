/**
 * Taps on a reminder: with POS open, in the background, or fully closed. Imports only the
 * specific emitter file, never the expo-notifications package root. Never throws.
 */
export type ReminderTapResponse = {
  /** The notification's identifier, which carries the account: pos.v1:<account>:... */
  identifier: string;
  /** The data we stored. Untrusted until validated. */
  data: unknown;
  /** Same tap, same key; lets the caller ignore a repeat. */
  key: string;
};

type RawResponse = {
  actionIdentifier?: string;
  notification?: {
    date?: number;
    request?: { identifier?: string; content?: { data?: unknown } };
  };
};

export type EmitterModule = Pick<
  typeof import('expo-notifications/build/NotificationsEmitter'),
  | 'addNotificationResponseReceivedListener'
  | 'getLastNotificationResponseAsync'
  | 'clearLastNotificationResponseAsync'
> & { DEFAULT_ACTION_IDENTIFIER: string };

const load = (): Promise<EmitterModule> => import('expo-notifications/build/NotificationsEmitter');

export function toTap(raw: unknown, defaultAction: string): ReminderTapResponse | null {
  const r = raw as RawResponse | null;
  const id = r?.notification?.request?.identifier;
  if (!r || typeof id !== 'string' || !id) return null;
  if (r.actionIdentifier !== undefined && r.actionIdentifier !== defaultAction) return null;
  return {
    identifier: id,
    data: r.notification?.request?.content?.data,
    key: `${id}@${String(r.notification?.date ?? '')}`,
  };
}

export type TapSource = {
  /** The tap that launched the app, if any. */
  initial(): Promise<ReminderTapResponse | null>;
  /** Taps while POS is running or backgrounded. Returns an unsubscribe. */
  subscribe(listener: (tap: ReminderTapResponse) => void): Promise<() => void>;
  /** Forget the last response so it is not delivered twice. */
  clear(): Promise<void>;
};

export function createTapSource(loadModule: () => Promise<EmitterModule> = load): TapSource {
  return {
    async initial() {
      try {
        const m = await loadModule();
        return toTap(await m.getLastNotificationResponseAsync(), m.DEFAULT_ACTION_IDENTIFIER);
      } catch {
        return null;
      }
    },
    async subscribe(listener) {
      try {
        const m = await loadModule();
        const sub = m.addNotificationResponseReceivedListener((raw) => {
          const tap = toTap(raw, m.DEFAULT_ACTION_IDENTIFIER);
          if (tap) listener(tap);
        });
        return () => sub.remove();
      } catch {
        return () => undefined;
      }
    },
    async clear() {
      try {
        await (await loadModule()).clearLastNotificationResponseAsync();
      } catch {
        /* best effort */
      }
    },
  };
}

export const tapSource = createTapSource();
