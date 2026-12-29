import { createGoogleAccount } from './googleAccount';

const ios = '123-iphone.apps.googleusercontent.com';
const server = '123-server.apps.googleusercontent.com';
const names = ['ENABLED', 'IOS_CLIENT_ID', 'SERVER_CLIENT_ID'].map(
  (name) => `EXPO_PUBLIC_GOOGLE_${name === 'ENABLED' ? 'SIGN_IN_ENABLED' : name}`,
);
const set = (...values: (string | undefined)[]) =>
  names.forEach((name, index) => {
    if (values[index] === undefined) delete process.env[name];
    else process.env[name] = values[index];
  });
beforeEach(() => set('true', ios, server));
afterAll(() => set());

function library() {
  const GoogleSignin = {
    configure: jest.fn(),
    signIn: jest.fn(async (): Promise<unknown> => ({
      type: 'success',
      data: { idToken: 'proof', user: { email: 'maya@example.com', name: ' Maya Reed ' } },
    })),
    signOut: jest.fn(async () => null),
    revokeAccess: jest.fn(async () => null),
  };
  const load = jest.fn(() => ({ GoogleSignin }) as never);
  return { GoogleSignin, load, account: createGoogleAccount(load, 'ios') };
}

test('there only with the exact switch, both client IDs, and on iPhone', () => {
  const { account, load } = library();
  expect(account.available()).toBe(true);
  expect(createGoogleAccount(load, 'android').available()).toBe(false);
  for (const values of [
    [undefined, ios, server],
    ['TRUE', ios, server],
    ['true', undefined, server],
    ['true', ios, 'something else'],
  ]) {
    set(...values);
    expect(account.available()).toBe(false);
  }
  // Asking never loads the native part.
  expect(load).not.toHaveBeenCalled();
});

test('asks for name and email only, once set up, and gives back the proof', async () => {
  const { account, GoogleSignin, load } = library();
  await expect(account.choose()).resolves.toEqual({
    kind: 'chosen',
    idToken: 'proof',
    person: { email: 'maya@example.com', name: 'Maya Reed' },
  });
  await account.choose();
  expect(load).toHaveBeenCalledTimes(1);
  expect(GoogleSignin.configure).toHaveBeenCalledTimes(1);
  expect(GoogleSignin.configure).toHaveBeenCalledWith({ iosClientId: ios, webClientId: server });
});

test('closing the window is no error', async () => {
  const { account, GoogleSignin } = library();
  GoogleSignin.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
  await expect(account.choose()).resolves.toEqual({ kind: 'closed' });
});

test('an app without the native part says so and does not crash', async () => {
  const account = createGoogleAccount(() => {
    throw new Error('RNGoogleSignin could not be found');
  }, 'ios');
  await expect(account.choose()).rejects.toMatchObject({ reason: 'missing' });
});

test('what Google said about a failure is never passed on', async () => {
  const { account, GoogleSignin } = library();
  GoogleSignin.signIn.mockRejectedValueOnce(new Error('maya@example.com secret'));
  await expect(account.choose()).rejects.toMatchObject({
    reason: 'failed',
    message: 'Google sign-in did not finish.',
  });
  GoogleSignin.signIn.mockResolvedValueOnce({
    type: 'success',
    data: { idToken: null, user: { email: 'maya@example.com', name: null } },
  });
  await expect(account.choose()).rejects.toMatchObject({ reason: 'failed' });
});
