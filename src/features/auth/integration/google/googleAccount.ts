import { Platform } from 'react-native';
import { googleClientIds } from '@/config/env';

export type GooglePerson = { email: string; name?: string };
export type GoogleAnswer =
  { kind: 'chosen'; idToken: string; person: GooglePerson } | { kind: 'closed' };

/** Google's own window could not do its work. Never carries what Google said. */
export class GoogleAccountError extends Error {
  constructor(readonly reason: 'missing' | 'failed' | 'closed') {
    super('Google sign-in did not finish.');
    this.name = 'GoogleAccountError';
  }
}

export type GoogleAccount = {
  /** False: no button anywhere. */
  available(): boolean;
  /** Opens Google's window. The person always chooses the account. */
  choose(): Promise<GoogleAnswer>;
  /** Google forgets that this account uses POS. Only after an account was deleted. */
  disconnect(): Promise<void>;
  /** Removes what Google's library keeps on this phone. */
  forget(): Promise<void>;
};

type Library = typeof import('@react-native-google-signin/google-signin');

/**
 * The only file that knows Google's library. It is loaded on the first tap: an app built before the
 * library was added has no native part of it, and loading it there would stop the whole app.
 */
export function createGoogleAccount(
  load: () => Library = () =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@react-native-google-signin/google-signin') as Library,
  platform: string = Platform.OS,
): GoogleAccount {
  let ready: Library['GoogleSignin'] | undefined;
  const library = () => {
    const ids = googleClientIds();
    if (!ids) throw new GoogleAccountError('missing');
    if (!ready) {
      try {
        const { GoogleSignin } = load();
        // Name and email only. No access to anything else, now or offline.
        GoogleSignin.configure({ iosClientId: ids.ios, webClientId: ids.server });
        ready = GoogleSignin;
      } catch {
        throw new GoogleAccountError('missing');
      }
    }
    return ready;
  };
  return {
    // Android needs its own setup and tests first.
    available: () => platform === 'ios' && googleClientIds() !== undefined,
    async choose() {
      const google = library();
      let answer;
      try {
        answer = await google.signIn();
      } catch {
        throw new GoogleAccountError('failed');
      }
      if (answer.type === 'cancelled') return { kind: 'closed' };
      const { idToken, user } = answer.data;
      if (!idToken) throw new GoogleAccountError('failed');
      const name = user.name?.trim();
      return {
        kind: 'chosen',
        idToken,
        person: { email: user.email, ...(name ? { name } : {}) },
      };
    },
    async disconnect() {
      await library()
        .revokeAccess()
        .catch(() => undefined);
    },
    async forget() {
      await library()
        .signOut()
        .catch(() => undefined);
    },
  };
}
export const googleAccount = createGoogleAccount();
