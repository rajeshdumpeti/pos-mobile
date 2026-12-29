import { ApiError } from '@/api';
import { createGoogleWorkflow } from './googleWorkflow';

const answered = (code: string, status = 409) => new ApiError('http', 'x', { code, status });
function setup() {
  const account = {
    available: () => true,
    choose: jest.fn(async (): Promise<unknown> => ({
      kind: 'chosen',
      idToken: 'proof',
      person: { email: 'noah@example.com', name: 'Noah Park' },
    })),
    forget: jest.fn(async () => undefined),
    disconnect: jest.fn(async () => undefined),
  };
  const signInWithGoogle = jest.fn(async (_body: object) => undefined);
  const workflow = createGoogleWorkflow(account as never, { signInWithGoogle } as never);
  return { account, signInWithGoogle, workflow };
}

test('a known person is in with one call, and nothing is kept', async () => {
  const { account, signInWithGoogle, workflow } = setup();
  await expect(workflow.start()).resolves.toBe('signedIn');
  expect(signInWithGoogle).toHaveBeenCalledWith({ id_token: 'proof', create_account: false });
  expect(account.forget).toHaveBeenCalledTimes(1);
  expect(workflow.getPerson()).toBeUndefined();
});

test('closing Google asks the server nothing', async () => {
  const { account, signInWithGoogle, workflow } = setup();
  account.choose.mockResolvedValueOnce({ kind: 'closed' });
  await expect(workflow.start()).resolves.toBe('closed');
  expect(signInWithGoogle).not.toHaveBeenCalled();
});

test('a new person accepts the documents first; the same proof is used', async () => {
  const { signInWithGoogle, workflow } = setup();
  signInWithGoogle.mockRejectedValueOnce(answered('google_sign_up_required'));
  await expect(workflow.start()).resolves.toBe('newAccount');
  expect(workflow.getPerson()).toEqual({ email: 'noah@example.com', name: 'Noah Park' });
  await workflow.createAccount({
    mode: 'required',
    legalConsentRequired: true,
    termsVersion: 't1',
    termsUrl: 'https://example.com/t',
    privacyVersion: 'p1',
    privacyUrl: 'https://example.com/p',
  });
  expect(signInWithGoogle).toHaveBeenLastCalledWith({
    id_token: 'proof',
    create_account: true,
    terms_accepted: true,
    privacy_accepted: true,
    terms_version: 't1',
    privacy_version: 'p1',
  });
  expect(workflow.getPerson()).toBeUndefined();
});

test('an email with a password asks for it; a wrong one can be typed again', async () => {
  const { signInWithGoogle, workflow } = setup();
  signInWithGoogle.mockRejectedValueOnce(answered('google_password_required'));
  await expect(workflow.start()).resolves.toBe('password');
  signInWithGoogle.mockRejectedValueOnce(answered('google_password_incorrect', 403));
  await expect(workflow.connect('wrong')).rejects.toBeInstanceOf(ApiError);
  expect(workflow.getPerson()).toBeDefined();
  await workflow.connect('right');
  expect(signInWithGoogle).toHaveBeenLastCalledWith({
    id_token: 'proof',
    create_account: false,
    password: 'right',
  });
});

test('an old proof is thrown away, and without one nothing is sent', async () => {
  const { signInWithGoogle, workflow } = setup();
  signInWithGoogle.mockRejectedValueOnce(answered('google_password_required'));
  await workflow.start();
  signInWithGoogle.mockRejectedValueOnce(answered('google_credential_invalid', 400));
  await expect(workflow.connect('right')).rejects.toBeInstanceOf(ApiError);
  expect(workflow.getPerson()).toBeUndefined();
  await expect(workflow.connect('right')).rejects.toMatchObject({
    metadata: { code: 'google_credential_invalid' },
  });
  expect(signInWithGoogle).toHaveBeenCalledTimes(2);
});

test('any other problem ends the attempt', async () => {
  const { signInWithGoogle, workflow } = setup();
  signInWithGoogle.mockRejectedValueOnce(new ApiError('network', 'x'));
  await expect(workflow.start()).rejects.toMatchObject({ category: 'network' });
  expect(workflow.getPerson()).toBeUndefined();
});
