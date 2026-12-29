import { ApiError } from '@/api';
import type { RegistrationPolicy } from '../registrationWorkflow';
import type { SessionWorkflow } from '../sessionWorkflow';
import type { GoogleAccount, GooglePerson } from './googleAccount';

/** What is still missing after Google answered. */
export type GoogleStep = 'newAccount' | 'password';
export type GoogleOutcome = 'signedIn' | 'closed' | GoogleStep;

const steps: Record<string, GoogleStep> = {
  google_sign_up_required: 'newAccount',
  google_password_required: 'password',
};

/**
 * Keeps Google's proof between the pages of one sign-in, in memory only and never in a route. The
 * pages see the name and the email of the person, never the proof.
 */
export function createGoogleWorkflow(
  account: GoogleAccount,
  session: Pick<SessionWorkflow, 'signInWithGoogle'>,
) {
  let proof: string | undefined;
  let person: GooglePerson | undefined;
  const listeners = new Set<() => void>();
  const put = (nextProof?: string, nextPerson?: GooglePerson) => {
    proof = nextProof;
    person = nextPerson;
    listeners.forEach((listener) => listener());
  };
  const send = async (extra: Omit<Parameters<typeof session.signInWithGoogle>[0], 'id_token'>) => {
    if (!proof) throw new ApiError('http', 'Google has to be asked again.', EXPIRED);
    try {
      await session.signInWithGoogle({ ...extra, id_token: proof });
      put();
    } catch (error) {
      // Google's proof is good for ten minutes. Afterwards the person starts again.
      if (codeOf(error) === EXPIRED.code) put();
      throw error;
    }
  };
  return {
    available: account.available,
    getPerson: () => person,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    start: async (): Promise<GoogleOutcome> => {
      put();
      const answer = await account.choose();
      if (answer.kind === 'closed') return 'closed';
      // POS has its own session. Google's library keeps nothing on this phone.
      void account.forget().catch(() => undefined);
      put(answer.idToken, answer.person);
      try {
        await send({ create_account: false });
        return 'signedIn';
      } catch (error) {
        const step = steps[codeOf(error) ?? ''];
        if (step) return step;
        put();
        throw error;
      }
    },
    createAccount: (policy: RegistrationPolicy) =>
      send({
        create_account: true,
        ...(policy.mode === 'required'
          ? {
              terms_accepted: true,
              privacy_accepted: true,
              terms_version: policy.termsVersion,
              privacy_version: policy.privacyVersion,
            }
          : {}),
      }),
    connect: (password: string) => send({ create_account: false, password }),
    clear: () => put(),
  };
}
export type GoogleWorkflow = ReturnType<typeof createGoogleWorkflow>;

const EXPIRED = { code: 'google_credential_invalid', status: 400 };
const codeOf = (error: unknown) => (error instanceof ApiError ? error.metadata.code : undefined);
