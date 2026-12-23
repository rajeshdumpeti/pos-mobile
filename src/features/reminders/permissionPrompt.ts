import type { PromptStore } from './storage';

export type PromptDeps = {
  accountId: string;
  store: PromptStore;
  /** The current OS authorization, for example 'notDetermined'. May reject. */
  authorization: () => Promise<string>;
  /** Opens the existing permission screen. */
  open: () => void;
  /** True when Today or Plan is showing and no form or sheet is open. */
  clear: () => boolean;
};

export type PermissionPrompt = {
  /** The first confirmed save with a future start time asks to be prompted. */
  request(): void;
  /** Call whenever the screen state changes. Opens the screen at most once per account, ever. */
  tryOpen(): Promise<boolean>;
};

/**
 * Contextual, never at launch: after a confirmed save with a future start, once Today or Plan is
 * showing again and only while permission is not yet determined. Whatever the user chooses,
 * including "Not now", the screen never opens by itself again for this account.
 */
export function createPermissionPrompt(deps: PromptDeps): PermissionPrompt {
  let pending = false;
  let busy = false;
  return {
    request() {
      pending = true;
    },
    async tryOpen() {
      if (!pending || busy || !deps.clear()) return false;
      busy = true;
      try {
        if (await deps.store.wasShown(deps.accountId)) {
          pending = false;
          return false;
        }
        let authorization: string;
        try {
          authorization = await deps.authorization();
        } catch {
          pending = false;
          return false;
        }
        if (authorization !== 'notDetermined') {
          pending = false;
          return false; // allowed already, or denied: never ask again by ourselves
        }
        if (!deps.clear()) return false; // the user moved on; stay pending and try later
        pending = false;
        await deps.store.markShown(deps.accountId);
        deps.open();
        return true;
      } finally {
        busy = false;
      }
    },
  };
}
