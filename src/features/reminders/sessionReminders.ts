import type { ReminderEngine } from '@/lib/reminders';
import type { SessionState } from '@/features/auth/session/sessionState';
import type { AlertStore } from './storage';

export type SessionRemindersDeps = {
  engine: ReminderEngine;
  alerts: Pick<AlertStore, 'clearAll'>;
  setAccount: (account: string | null) => void;
  /** isRemindersBuildEnabled() */
  flagOn: () => boolean;
  /** The foreground banner handler for the whole signed-in app. */
  handler: { acquire: () => void; release: () => void };
};

/**
 * Follows the session and keeps reminders honest about who is signed in.
 *  - signedOut (sign out, sign out everywhere, session ended, signed out at cold start):
 *    cancel everything and clear the alert record. Needs no network.
 *  - restoring and restorationFailed change nothing: the user may still be signed in.
 *  - a different account signing in: the old account's reminders are cancelled first.
 *  - flag off: nothing may be scheduled, and leftovers are cancelled once at sign-in.
 */
export function createSessionReminders(deps: SessionRemindersDeps) {
  let lastAccount: string | null = null;
  let cleanedFor: string | null = null;
  let handlerOn = false;
  const acquire = () => {
    if (handlerOn) return;
    handlerOn = true;
    deps.handler.acquire();
  };
  const release = () => {
    if (!handlerOn) return; // never touch the native handler if we never set it
    handlerOn = false;
    deps.handler.release();
  };
  const wipe = () => {
    void deps.engine.cancelAll();
    void deps.alerts.clearAll();
  };
  return {
    onSession(state: SessionState): void {
      if (state.status === 'signedOut') {
        deps.setAccount(null);
        release();
        wipe();
        lastAccount = null;
        cleanedFor = null;
        return;
      }
      if (state.status !== 'signedIn') return; // restoring, restorationFailed: touch nothing
      const account = state.account.accountId;
      if (lastAccount !== null && lastAccount !== account) {
        deps.setAccount(null);
        wipe(); // queued before anything the new account can schedule
      }
      lastAccount = account;
      if (!deps.flagOn()) {
        deps.setAccount(null);
        release();
        if (cleanedFor !== account) {
          cleanedFor = account;
          wipe();
        }
        return;
      }
      deps.setAccount(account);
      acquire();
    },
  };
}
